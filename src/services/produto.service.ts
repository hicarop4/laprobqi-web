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
import type { MovimentacaoEstoqueRepository } from "@/repositories/movimentacao-estoque.repository";
import {
  TipoMovimentacao,
  type AutorMovimentacao,
  type ProdutoMovimentado,
} from "@/models/movimentacao-estoque";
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

/**
 * A quantidade movimentada, já arredondada como será gravada. Abaixo de
 * 0,000001 o arredondamento a zera: a entrada ou saída não mudaria nada e só
 * deixaria um registro vazio no histórico.
 */
function validarMovimentacao(quantidade: number): number {
  if (!Number.isFinite(quantidade)) throw new QuantidadeInvalidaError();
  const arredondada = arredondarQuantidade(quantidade);
  if (arredondada <= 0) throw new QuantidadeInvalidaError();
  return arredondada;
}

/** O total depois da movimentação, recusado se estourar o limite do número. */
function totalFinito(valor: number): number {
  if (!Number.isFinite(valor)) throw new QuantidadeInvalidaError();
  return valor;
}

/**
 * CAMADA DE LÓGICA DE NEGÓCIO do estoque de reagentes (RF-11 a RF-13). Como
 * no Android, qualquer membro autenticado cadastra, edita e movimenta
 * produtos; as regras que o caso de uso Gerenciar estoque pede — unidade
 * padronizada, saída limitada ao disponível — ficam aqui.
 *
 * Toda mudança de quantidade (cadastro, entrada, saída, ajuste e exclusão)
 * entra no histórico do estoque, lido no relatório do Coordenador.
 */
export class ProdutoService {
  constructor(
    private readonly repo: ProdutoRepository = repositorios.produtos,
    private readonly historico: Pick<MovimentacaoEstoqueRepository, "registrar"> = repositorios.movimentacoesEstoque,
  ) {}

  /**
   * O histórico não pode desfazer a operação principal: se a gravação falhar,
   * a quantidade já alterada continua valendo, e o erro fica só no console.
   */
  private async registrarHistorico(
    produto: ProdutoMovimentado,
    tipo: TipoMovimentacao,
    quantidadeAnterior: number | null,
    quantidadeNova: number | null,
    autor: AutorMovimentacao,
  ): Promise<void> {
    await this.historico
      .registrar({
        produtoId: produto.id ?? "",
        produtoNome: produto.nome,
        unidade: produto.unidade,
        tipo,
        quantidadeAnterior,
        quantidadeNova,
        usuarioId: autor.id,
        usuarioNome: autor.nome,
      })
      .catch((e: unknown) => console.error("Falha ao registrar o histórico do estoque:", e));
  }

  /** Altera a quantidade e registra o antes e o depois no histórico. */
  private async alterar(
    produto: ProdutoMovimentado,
    tipo: TipoMovimentacao,
    autor: AutorMovimentacao,
    calcular: (atual: number) => number,
  ): Promise<number> {
    let anterior: number | null = null;
    const nova = await this.repo.alterarQuantidade(produto.id!, (atual) => {
      // A transação pode repetir; vale o valor da tentativa que gravou.
      anterior = atual;
      return calcular(atual);
    });
    await this.registrarHistorico(produto, tipo, anterior, nova, autor);
    return nova;
  }

  /** Inventário sempre atualizado (RNF-05), pronto para o `useTempoReal`. */
  escutar = (aoReceber: AoReceber<Produto[]>, aoFalhar: AoFalhar): CancelarEscuta =>
    this.repo.escutarTodosProdutos(aoReceber, aoFalhar);

  /**
   * Cadastra um produto com a quantidade inicial (RF-11).
   *
   * @throws {ProdutoInvalidoError}
   */
  async cadastrar(dados: NovoProduto, autor: AutorMovimentacao): Promise<Produto> {
    const validos = validarDados(dados);
    if (!naoNegativo(validos.quantidade)) throw new ProdutoInvalidoError("quantidade-invalida");
    const criado = await this.repo.criarProduto({
      ...validos,
      quantidade: arredondarQuantidade(validos.quantidade),
    });
    await this.registrarHistorico(criado, TipoMovimentacao.CADASTRO, null, criado.quantidade, autor);
    return criado;
  }

  /**
   * Edita o produto, sem mexer na quantidade (RF-11).
   *
   * @throws {ProdutoInvalidoError}
   */
  async editar(id: string, dados: DadosProduto): Promise<void> {
    await this.repo.atualizarDados(id, validarDados(dados));
  }

  async excluir(
    produto: ProdutoMovimentado & Pick<Produto, "quantidade">,
    autor: AutorMovimentacao,
  ): Promise<void> {
    await this.repo.excluirProduto(produto.id!);
    await this.registrarHistorico(produto, TipoMovimentacao.EXCLUSAO, produto.quantidade, null, autor);
  }

  /**
   * Soma a quantidade ao estoque, na unidade do produto (RF-11). Devolve o
   * novo total.
   *
   * @throws {QuantidadeInvalidaError}
   */
  async registrarEntrada(
    produto: ProdutoMovimentado,
    quantidade: number,
    autor: AutorMovimentacao,
  ): Promise<number> {
    const entrada = validarMovimentacao(quantidade);
    return this.alterar(produto, TipoMovimentacao.ENTRADA, autor, (atual) =>
      totalFinito(arredondarQuantidade(atual + entrada)),
    );
  }

  /**
   * Ajuste de inventário pela Gestão do Coordenador: grava a quantidade
   * contada, em vez de somar ou subtrair.
   *
   * @throws {ProdutoInvalidoError}
   */
  async ajustarQuantidade(
    produto: ProdutoMovimentado,
    quantidade: number,
    autor: AutorMovimentacao,
  ): Promise<number> {
    if (!naoNegativo(quantidade)) throw new ProdutoInvalidoError("quantidade-invalida");
    const nova = arredondarQuantidade(quantidade);
    return this.alterar(produto, TipoMovimentacao.AJUSTE, autor, () => nova);
  }

  /**
   * Grava as linhas válidas de uma importação por CSV (ver
   * `models/importacao.ts`), uma a uma: uma falha não desfaz as anteriores e
   * fica listada no resultado.
   */
  async importar(
    linhas: LinhaPlano<NovoProduto>[],
    autor: AutorMovimentacao,
  ): Promise<ResultadoImportacao> {
    const resultado: ResultadoImportacao = { gravados: 0, falhas: [] };
    for (const linha of linhas) {
      if (!linha.dados || (linha.situacao !== "novo" && linha.situacao !== "atualizar")) continue;
      try {
        if (linha.situacao === "novo") {
          await this.cadastrar(linha.dados, autor);
        } else {
          const { quantidade, ...dados } = linha.dados;
          await this.editar(linha.alvoId!, dados);
          if (linha.mudancas?.includes("quantidade"))
            await this.ajustarQuantidade(
              { id: linha.alvoId!, nome: dados.nome, unidade: dados.unidade },
              quantidade,
              autor,
            );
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
  async registrarSaida(
    produto: ProdutoMovimentado,
    quantidade: number,
    autor: AutorMovimentacao,
  ): Promise<number> {
    const saida = validarMovimentacao(quantidade);
    return this.alterar(produto, TipoMovimentacao.SAIDA, autor, (atual) => {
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
