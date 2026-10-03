import type { ItemChecklist } from "@/models/checklist";
import type { Localizacao, PresencaLab } from "@/models/presenca";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/** Dados do check-in; datas e status são definidos pelo repositório. */
export interface NovaEntrada {
  usuarioId: string;
  usuarioNome: string;
  usuarioEmail: string;
  localizacao: Localizacao;
}

/**
 * CAMADA DE ACESSO A DADOS — contrato do repositório de presenças (RNF-08).
 * Espelha `PresencaLabRepository` do Android (registrar entrada e saída,
 * buscar a presença ativa, listar), com escuta em tempo real no lugar das
 * consultas avulsas.
 */
export interface PresencaRepository {
  /** Check-in em aberto (status PRESENTE) do usuário, se houver. */
  buscarPresencaAtiva(usuarioId: string): Promise<PresencaLab | null>;

  /** Registra o check-in com o instante do servidor e as strings legadas. */
  registrarEntrada(entrada: NovaEntrada): Promise<PresencaLab>;

  /** Registra o check-out com o checklist confirmado. */
  registrarSaida(presencaId: string, checklist: ItemChecklist[]): Promise<void>;

  /** Presenças do usuário, mais recentes primeiro, a cada alteração (RNF-06). */
  escutarPresencasDoUsuario(
    usuarioId: string,
    aoReceber: AoReceber<PresencaLab[]>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta;
}
