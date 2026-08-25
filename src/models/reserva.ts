import type { Timestamp } from "firebase/firestore";

/**
 * CAMADA DE DOMÍNIO — entidade Reserva (coleção Firestore `reservas`).
 * Espelha o documento realmente gravado pelo app Android, não o modelo Java:
 * lá os campos são declarados como String e convertidos para Timestamp na
 * fronteira do repositório (ver `docs/FIREBASE.md`, seção 5).
 */

/** Status de uma reserva. Persistido no Firestore como string. */
export enum StatusReserva {
  ATIVA = "ATIVA",
  CANCELADA = "CANCELADA",
  FINALIZADA = "FINALIZADA",
}

export interface Reserva {
  id?: string;
  equipamentoId: string;
  /** Desnormalizado: evita uma leitura extra ao listar reservas. */
  equipamentoNome: string;
  /** UID do dono. As Security Rules exigem que seja o do usuário autenticado. */
  usuarioId: string;
  /** Desnormalizado, como no Android. */
  usuarioNome: string;
  /** Data de início, com a hora zerada. */
  dataReserva: Date;
  /**
   * Data de término (RF-07 — reservas podem abranger dias diferentes). Campo
   * NOVO da versão web: existe no modelo Java, mas o repositório Android nunca
   * o grava nem o lê. Ao exibir uma reserva de vários dias, o Android mostrará
   * apenas o dia inicial — degradação graciosa, não quebra.
   */
  dataFim: Date;
  /**
   * Início efetivo: instante completo (data + hora), não apenas o horário.
   * É o que permite reservas de vários dias e a comparação direta de conflitos.
   */
  horaInicio: Date;
  /** Término efetivo: instante completo (data + hora). */
  horaFim: Date;
  status: StatusReserva;
  dataCriacao?: Date;
}

/** Dados informados pelo usuário ao criar uma reserva (RF-07). */
export type NovaReserva = Pick<
  Reserva,
  "equipamentoId" | "equipamentoNome" | "horaInicio" | "horaFim"
>;

/** Rótulos legíveis para exibição na interface. */
export const ROTULOS_STATUS_RESERVA: Record<StatusReserva, string> = {
  [StatusReserva.ATIVA]: "Ativa",
  [StatusReserva.CANCELADA]: "Cancelada",
  [StatusReserva.FINALIZADA]: "Finalizada",
};

/**
 * Antecedência mínima para alterar ou cancelar uma reserva (RF-08), em
 * milissegundos. Duas horas em relação ao início.
 */
export const ANTECEDENCIA_MINIMA_MS = 2 * 60 * 60 * 1000;

/** Verdadeiro se a reserva ainda pode ser alterada ou cancelada (RF-08). */
export function podeAlterar(reserva: Reserva, agora: Date = new Date()): boolean {
  if (reserva.status !== StatusReserva.ATIVA) return false;
  return reserva.horaInicio.getTime() - agora.getTime() > ANTECEDENCIA_MINIMA_MS;
}

/**
 * Verdadeiro se dois períodos se sobrepõem (RF-07 — impedir reservas
 * sobrepostas). Bordas coincidentes não conflitam: uma reserva que termina às
 * 12h não impede outra que começa às 12h.
 */
export function haConflito(
  inicioA: Date,
  fimA: Date,
  inicioB: Date,
  fimB: Date,
): boolean {
  return inicioA.getTime() < fimB.getTime() && inicioB.getTime() < fimA.getTime();
}

/** Converte um Timestamp do Firestore (ou string legada) em Date. */
export function paraData(valor: unknown): Date | undefined {
  if (valor == null) return undefined;
  if (valor instanceof Date) return valor;
  if (typeof valor === "object" && "toDate" in valor) {
    return (valor as Timestamp).toDate();
  }
  if (typeof valor === "string") {
    const d = new Date(valor);
    return Number.isNaN(d.getTime()) ? undefined : d;
  }
  return undefined;
}
