import { repositorios } from "@/repositories";
import {
  CATEGORIAS_PRODUTO,
  UNIDADES_PRODUTO,
  arredondarQuantidade,
  type DadosProduto,
  type NovoProduto,
  type Produto,
} from "@/models/produto";
import type { ProdutoRepository } from "@/repositories/produto.repository";
import type { LinhaPlano } from "@/models/importacao";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

export type MotivoProdutoInvalido =
  | "nome-vazio"
  | "categoria-invalida"
  | "unidade-invalida"
  | "quantidade-invalida"
  | "minimo-invalido"
  | "validade-invalida";

/** Dados recusados no cadastro ou na edição (RF-11). */
export class ProdutoInvalidoError extends Error {
  constructor(readonly motivo: MotivoProdutoInvalido) {
    super(`Produto inválido: ${motivo}.`);
    this.name = "ProdutoInvalidoError";
  }
}

/** Entrada ou saída com quantidade zero, negativa ou que não é número. */
export class QuantidadeInvalidaError extends Error {
  constructor() {
    super("A quantidade deve ser maior que zero.");
    this.name = "QuantidadeInvalidaError";
  }
}

/**
 * Saída maior que o estoque (caso de uso Gerenciar estoque, fluxo 4a).
 * `disponivel` é o total lido no banco no momento da saída.
 */
export class EstoqueInsuficienteError extends Error {
  constructor(readonly disponivel: number) {
    super(`Estoque insuficiente: há ${disponivel}.`);
    this.name = "EstoqueInsuficienteError";
  }
}

const naoNegativo = (valor: number) => Number.isFinite(valor) && valor >= 0;

function validarDados<T extends DadosProduto>(dados: T): T {
  const nome = dados.nome.trim();
  if (!nome) throw new ProdutoInvalidoError("nome-vazio");
  if (!Object.hasOwn(CATEGORIAS_PRODUTO, dados.codigo)) {
    throw new ProdutoInvalidoError("categoria-invalida");
  }
  if (!UNIDADES_PRODUTO.includes(dados.unidade)) throw new ProdutoInvalidoError("unidade-invalida");
  if (dados.quantidadeMinima !== undefined && !naoNegativo(dados.quantidadeMinima)) {
    throw new ProdutoInvalidoError("minimo-invalido");
  }
  if (dados.validade && Number.isNaN(dados.validade.getTime())) {
    throw new ProdutoInvalidoError("validade-invalida");
  }
  return { ...dados, nome, observacoes: dados.observacoes.trim() };
}

function validarMovimentacao(quantidade: number): number {
  if (!Number.isFinite(quantidade) || quantidade <= 0) throw new QuantidadeInvalidaError();
  return quantidade;
}

/**
 * CAMADA DE LÓGICA DE NEGÓCIO do estoque de reagentes (RF-11 a RF-13). Como
 * no Android, qualquer membro autenticado cadastra, edita e movimenta
 * produtos; as regras que o caso de uso Gerenciar estoque pede — unidade
 * padronizada, saída limitada ao disponível — ficam aqui.
 */
export class ProdutoService {
  constructor(private readonly repo: ProdutoRepository = repositorios.produtos) {}

  /** Inventário sempre atualizado (RNF-05), pronto para o `useTempoReal`. */
  escutar = (aoReceber: AoReceber<Produto[]>, aoFalhar: AoFalhar): CancelarEscuta =>
    this.repo.escutarTodosProdutos(aoReceber, aoFalhar);

  /**
   * Cadastra um produto com a quantidade inicial (RF-11).
   *
   * @throws {ProdutoInvalidoError}
   */
  async cadastrar(dados: NovoProduto): Promise<Produto> {
    const validos = validarDados(dados);
    if (!naoNegativo(validos.quantidade)) throw new ProdutoInvalidoError("quantidade-invalida");
    return this.repo.criarProduto({
      ...validos,
      quantidade: arredondarQuantidade(validos.quantidade),
    });
  }

  /**
   * Edita o produto, sem mexer na quantidade (RF-11).
   *
   * @throws {ProdutoInvalidoError}
   */
  async editar(id: string, dados: DadosProduto): Promise<void> {
    await this.repo.atualizarDados(id, validarDados(dados));
  }

  excluir(id: string): Promise<void> {
    return this.repo.excluirProduto(id);
  }

  /**
   * Soma a quantidade ao estoque, na unidade do produto (RF-11). Devolve o
   * novo total.
   *
   * @throws {QuantidadeInvalidaError}
   */
  async registrarEntrada(id: string, quantidade: number): Promise<number> {
    const entrada = validarMovimentacao(quantidade);
    return this.repo.alterarQuantidade(id, (atual) => arredondarQuantidade(atual + entrada));
  }

  /**
   * Ajuste de inventário pela Gestão do Coordenador: grava a quantidade
   * contada, em vez de somar ou subtrair.
   *
   * @throws {ProdutoInvalidoError}
   */
  async ajustarQuantidade(id: string, quantidade: number): Promise<number> {
    if (!naoNegativo(quantidade)) throw new ProdutoInvalidoError("quantidade-invalida");
    const nova = arredondarQuantidade(quantidade);
    return this.repo.alterarQuantidade(id, () => nova);
  }

  /**
   * Grava as linhas válidas de uma importação por CSV (ver
   * `models/importacao.ts`), uma a uma: uma falha não desfaz as anteriores e
   * fica listada no resultado.
   */
  async importar(linhas: LinhaPlano<NovoProduto>[]): Promise<ResultadoImportacao> {
    const resultado: ResultadoImportacao = { gravados: 0, falhas: [] };
    for (const linha of linhas) {
      if (!linha.dados || (linha.situacao !== "novo" && linha.situacao !== "atualizar")) continue;
      try {
        if (linha.situacao === "novo") {
          await this.cadastrar(linha.dados);
        } else {
          const { quantidade, ...dados } = linha.dados;
          await this.editar(linha.alvoId!, dados);
          if (linha.mudancas?.includes("quantidade"))
            await this.ajustarQuantidade(linha.alvoId!, quantidade);
        }
        resultado.gravados++;
      } catch {
        resultado.falhas.push({ linha: linha.linha, nome: linha.nome });
      }
    }
    return resultado;
  }

  /**
   * Retira a quantidade do estoque (RF-11). A conferência com o disponível é
   * feita dentro da transação, com o total do banco, e não com o da tela.
   *
   * @throws {QuantidadeInvalidaError}
   * @throws {EstoqueInsuficienteError}
   */
  async registrarSaida(id: string, quantidade: number): Promise<number> {
    const saida = validarMovimentacao(quantidade);
    return this.repo.alterarQuantidade(id, (atual) => {
      const nova = arredondarQuantidade(atual - saida);
      if (nova < 0) throw new EstoqueInsuficienteError(atual);
      return nova;
    });
  }
}

/** Resultado de uma importação: quantas linhas gravaram e quais falharam. */
export interface ResultadoImportacao {
  gravados: number;
  falhas: { linha: number; nome: string }[];
}

/** Instância padrão pronta para uso na camada de apresentação. */
export const produtoService = new ProdutoService();
