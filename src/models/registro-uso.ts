/**
 * CAMADA DE DOMÍNIO — entidade RegistroUso (coleção Firestore `registros_uso`):
 * o uso efetivo de um equipamento reservado (RF-09).
 *
 * O schema é o que o Android definiu, mas o app nunca chegou a criar esses
 * documentos — só os lista. Na web, o registro nasce quando o horário da
 * reserva começa e é encerrado pelo usuário ou ao fim do horário.
 */

/** Status de um registro de uso. Persistido no Firestore como string. */
export enum StatusRegistroUso {
  EM_ANDAMENTO = "EM_ANDAMENTO",
  FINALIZADO = "FINALIZADO",
}

export interface RegistroUso {
  id?: string;
  equipamentoId: string;
  equipamentoNome: string;
  usuarioId: string;
  usuarioNome: string;
  /** Reserva que autorizou o uso. */
  reservaId: string;
  /** Instante de início do uso. */
  inicio: Date;
  /** Instante de término; ausente enquanto em andamento. */
  fim?: Date;
  status: StatusRegistroUso;
  observacoes: string;
}
