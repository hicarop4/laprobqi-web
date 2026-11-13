import type { Periodo, Reserva } from "@/models/reserva";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/** Dados de uma reserva nova; status e datas derivadas ficam com o repositório. */
export interface NovaReservaDados {
  equipamentoId: string;
  equipamentoNome: string;
  usuarioId: string;
  usuarioNome: string;
  periodo: Periodo;
}

/**
 * CAMADA DE ACESSO A DADOS — contrato das reservas (RF-07, RF-08). Espelha o
 * `ReservaRepository` do Android, com escutas em tempo real e consultas que
 * cortam por data no banco, para a leitura não crescer com o tempo.
 */
export interface ReservaRepository {
  /** Reservas ATIVAS de todos que ainda não terminaram (RF-06, RNF-05). */
  escutarAtivasAPartirDe(
    desde: Date,
    aoReceber: AoReceber<Reserva[]>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta;

  /** Reservas do usuário, de qualquer status, que terminam a partir de `desde`. */
  escutarDoUsuarioAPartirDe(
    usuarioId: string,
    desde: Date,
    aoReceber: AoReceber<Reserva[]>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta;

  /** Reservas ATIVAS do equipamento, para conferir conflito na hora de gravar. */
  buscarAtivasDoEquipamento(equipamentoId: string): Promise<Reserva[]>;

  /** Reservas ATIVAS do usuário, para iniciar e encerrar usos (RF-09). */
  buscarAtivasDoUsuario(usuarioId: string): Promise<Reserva[]>;

  criar(dados: NovaReservaDados): Promise<Reserva>;
  alterarPeriodo(id: string, periodo: Periodo): Promise<void>;
  cancelar(id: string): Promise<void>;
}
