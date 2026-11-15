/**
 * CAMADA DE DOMÍNIO — entrada da auditoria de reservas (coleção Firestore
 * `logs_reservas`). Cada criação, alteração ou cancelamento gera uma entrada
 * nova; as entradas não são editadas — o histórico é o próprio log, como no
 * Android (que cria um log novo ao cancelar).
 */

/**
 * Status do log. ⚠️ Vocabulário diferente do de `reservas` ("CONCLUIDA", não
 * "FINALIZADA"): é o que o Android grava, e precisa ser mantido.
 */
export enum StatusLogReserva {
  ATIVA = "ATIVA",
  CONCLUIDA = "CONCLUIDA",
  CANCELADA = "CANCELADA",
}

export interface LogReserva {
  id?: string;
  equipamentoId: string;
  equipamentoNome: string;
  usuarioId: string;
  usuarioNome: string;
  usuarioEmail: string;
  dataHoraInicio: Date;
  dataHoraFim: Date;
  status: StatusLogReserva;
  observacao: string;
  /** Instante do evento (gravado pelo próprio repositório). */
  dataHoraReserva?: Date;
  /** Preenchidos só em cancelamentos. */
  dataHoraCancelamento?: Date;
  motivoCancelamento?: string;
}
