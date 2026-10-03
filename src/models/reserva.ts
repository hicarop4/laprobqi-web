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
  /** Data de início, à meia-noite de Brasília (como o Android grava). */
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

/** Período escolhido pelo usuário ao reservar ou alterar (RF-07, RF-08). */
export interface Periodo {
  inicio: Date;
  fim: Date;
}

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

export type MotivoPeriodoInvalido = "fim-antes-do-inicio" | "inicio-no-passado";

/**
 * Valida o período de uma reserva nova ou alterada (RF-07). Devolve o motivo
 * da recusa, ou `null` se o período é aceitável. Não há duração máxima: a
 * especificação permite reservas de vários dias.
 */
export function validarPeriodo(
  periodo: Periodo,
  agora: Date = new Date(),
): MotivoPeriodoInvalido | null {
  if (periodo.fim.getTime() <= periodo.inicio.getTime()) return "fim-antes-do-inicio";
  if (periodo.inicio.getTime() <= agora.getTime()) return "inicio-no-passado";
  return null;
}

/**
 * Reservas ativas que conflitam com o período (RF-07). `ignorarId` exclui a
 * própria reserva ao alterar o horário dela.
 */
export function reservasConflitantes(
  periodo: Periodo,
  reservas: Reserva[],
  ignorarId?: string,
): Reserva[] {
  return reservas.filter(
    (r) =>
      r.status === StatusReserva.ATIVA &&
      r.id !== ignorarId &&
      haConflito(periodo.inicio, periodo.fim, r.horaInicio, r.horaFim),
  );
}

export type SituacaoReserva = "futura" | "em-andamento" | "encerrada";

/** Onde a reserva está no tempo, independentemente do status gravado. */
export function situacaoNoMomento(reserva: Reserva, agora: Date = new Date()): SituacaoReserva {
  if (agora.getTime() < reserva.horaInicio.getTime()) return "futura";
  if (agora.getTime() < reserva.horaFim.getTime()) return "em-andamento";
  return "encerrada";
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
