import type { DadosProduto, NovoProduto, Produto } from "@/models/produto";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/** O produto foi excluído enquanto alguém registrava entrada ou saída. */
export class ProdutoNaoEncontradoError extends Error {
  constructor(readonly id: string) {
    super(`Produto ${id} não encontrado.`);
    this.name = "ProdutoNaoEncontradoError";
  }
}

/**
 * CAMADA DE ACESSO A DADOS — contrato do estoque de reagentes (RF-11 a RF-13).
 *
 * Parte da interface `ProdutoRepository` do app Android, com os callbacks
 * convertidos em Promises e a lista escutada em tempo real. Uma diferença de
 * propósito: o Android grava a quantidade nova calculada na tela, e duas
 * saídas ao mesmo tempo podiam apagar uma à outra. Aqui a quantidade só muda
 * por {@link ProdutoRepository.alterarQuantidade}, que lê e grava numa
 * transação.
 */
export interface ProdutoRepository {
  criarProduto(dados: NovoProduto): Promise<Produto>;
  /** Altera tudo menos a quantidade. */
  atualizarDados(id: string, dados: DadosProduto): Promise<void>;
  excluirProduto(id: string): Promise<void>;

  /**
   * Lê a quantidade atual e grava a que `calcular` devolver, numa transação:
   * se outra pessoa mexer no produto no meio, a conta é refeita com o valor
   * novo. Se `calcular` lançar um erro, nada é gravado e o erro sobe.
   * Devolve a quantidade gravada.
   *
   * @throws {ProdutoNaoEncontradoError}
   */
  alterarQuantidade(id: string, calcular: (atual: number) => number): Promise<number>;

  /** Inventário completo, ordenado por nome, a cada alteração no banco (RNF-06). */
  escutarTodosProdutos(aoReceber: AoReceber<Produto[]>, aoFalhar: AoFalhar): CancelarEscuta;
}
