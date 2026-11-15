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
 *
 * Leituras devolvem documentos — numa reserva de vários dias, um por dia
 * (ver `models/reserva.ts`); quem exibe junta com `agruparReservas`. Escritas
 * recebem a reserva inteira e cuidam de dividir em dias.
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

  /**
   * Grava a reserva — um documento por dia do laboratório, numa escrita
   * única — e a devolve já agrupada.
   */
  criar(dados: NovaReservaDados): Promise<Reserva>;

  /** Novo horário de uma reserva de um dia que continua num dia só. */
  alterarPeriodo(id: string, periodo: Periodo): Promise<void>;

  /**
   * Troca a reserva por outra, numa escrita única: cancela os dias ativos da
   * antiga e grava os da nova. É como se altera uma reserva de vários dias,
   * ou uma de um dia que passa a ter vários.
   */
  substituir(antiga: Reserva, nova: NovaReservaDados): Promise<Reserva>;

  /** Cancela um documento (um dia). */
  cancelar(id: string): Promise<void>;

  /** Cancela a reserva inteira — todos os dias ainda ativos — numa escrita única. */
  cancelarReserva(reserva: Reserva): Promise<void>;
}
