import type { Produto } from "@/models/produto";
import type { Usuario } from "@/models/usuario";

/**
 * CAMADA DE DOMÍNIO — histórico do estoque (coleção Firestore NOVA
 * `movimentacoes_estoque`, exclusiva da versão web). Cada mudança na
 * quantidade de um produto gera uma entrada; as entradas nunca são editadas.
 *
 * O app Android não grava nesta coleção: movimentações feitas por ele mudam a
 * quantidade sem deixar histórico. Edições de nome, categoria ou validade
 * também ficam de fora — o log é das quantidades.
 */
export enum TipoMovimentacao {
  CADASTRO = "CADASTRO",
  ENTRADA = "ENTRADA",
  SAIDA = "SAIDA",
  /** Contagem de inventário gravada pela Gestão do Coordenador. */
  AJUSTE = "AJUSTE",
  EXCLUSAO = "EXCLUSAO",
}

export interface MovimentacaoEstoque {
  id?: string;
  produtoId: string;
  produtoNome: string;
  unidade: string;
  tipo: TipoMovimentacao;
  /** Quantidade antes da mudança; `null` no cadastro. */
  quantidadeAnterior: number | null;
  /** Quantidade depois da mudança; `null` na exclusão. */
  quantidadeNova: number | null;
  usuarioId: string;
  usuarioNome: string;
  /** Instante gravado pelo servidor. */
  dataHora: Date;
}

/** O que o service grava; o instante fica por conta do servidor. */
export type NovaMovimentacao = Omit<MovimentacaoEstoque, "id" | "dataHora">;

/** Dados do produto que o histórico guarda. */
export type ProdutoMovimentado = Pick<Produto, "id" | "nome" | "unidade">;

/** Quem fez a movimentação. */
export type AutorMovimentacao = Pick<Usuario, "id" | "nome">;

/**
 * Variação da quantidade (positiva na entrada, negativa na saída), ou `null`
 * quando não há antes ou depois para comparar.
 */
export function variacao(m: MovimentacaoEstoque): number | null {
  if (m.quantidadeAnterior === null || m.quantidadeNova === null) return null;
  return Math.round((m.quantidadeNova - m.quantidadeAnterior) * 1000) / 1000;
}
