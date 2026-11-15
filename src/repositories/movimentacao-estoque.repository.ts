import type { MovimentacaoEstoque, NovaMovimentacao } from "@/models/movimentacao-estoque";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/**
 * CAMADA DE ACESSO A DADOS — histórico do estoque (`movimentacoes_estoque`).
 * Só acrescenta: cada movimentação vira uma entrada nova.
 */
export interface MovimentacaoEstoqueRepository {
  registrar(movimentacao: NovaMovimentacao): Promise<void>;

  /** Movimentações no intervalo `[de, ate)`, da mais recente para a mais antiga (RNF-05). */
  escutarPorPeriodo(
    de: Date,
    ate: Date,
    aoReceber: AoReceber<MovimentacaoEstoque[]>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta;
}
