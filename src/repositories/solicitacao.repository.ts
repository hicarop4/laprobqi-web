import type { Decisor, SolicitacaoCoordenador } from "@/models/solicitacao";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/**
 * CAMADA DE ACESSO A DADOS — solicitações de perfil Coordenador (RF-15).
 * Parte da interface `SolicitacaoCoordenadorRepository` do app Android; a
 * criação fica de fora, porque na web ninguém se cadastra sozinho.
 */
export interface SolicitacaoRepository {
  /** Solicitações pendentes, a cada alteração (RNF-05). */
  escutarPendentes(
    aoReceber: AoReceber<SolicitacaoCoordenador[]>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta;

  /**
   * Marca a solicitação como aprovada, com os mesmos campos que o Android
   * grava. Com `usuarioIdPromovido`, o perfil desse usuário passa a
   * Coordenador na mesma escrita: ou as duas mudanças valem, ou nenhuma.
   */
  aprovar(id: string, decisor: Decisor, usuarioIdPromovido: string | null): Promise<void>;

  /** Marca a solicitação como rejeitada, com o motivo (RF-15). */
  rejeitar(id: string, decisor: Decisor, motivo: string): Promise<void>;
}
