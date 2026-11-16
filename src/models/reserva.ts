import type { Timestamp } from "firebase/firestore";

import { dataNoLaboratorio, instanteNoLaboratorio, somarDias } from "@/models/fuso-laboratorio";

/**
 * CAMADA DE DOMÍNIO — entidade Reserva (coleção Firestore `reservas`).
 * Espelha o documento realmente gravado pelo app Android, não o modelo Java:
 * lá os campos são declarados como String e convertidos para Timestamp na
 * fronteira do repositório (ver `docs/FIREBASE.md`, seção 5).
 *
 * **Reservas de vários dias.** O Android só procura conflito entre reservas
 * que começam no mesmo dia (`dataReserva`). Uma reserva que atravessasse a
 * meia-noite num documento só ficaria invisível para ele nos dias seguintes.
 * Por isso ela é gravada como um documento por dia do laboratório — os
 * "segmentos" —, ligados pelo `grupoId`. A web reagrupa os segmentos para
 * exibir a reserva inteira ({@link agruparReservas}); conflitos e status do
 * equipamento continuam conferidos dia a dia, como o Android faz.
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
  /**
   * Reserva de vários dias: id do primeiro segmento, repetido em todos.
   * Campo NOVO da web; ausente nas reservas de um dia só e nas do Android.
   */
  grupoId?: string;
  /** Início e fim da reserva inteira, repetidos em cada segmento. */
  grupoInicio?: Date;
  grupoFim?: Date;
  /**
   * Preenchido por {@link agruparReservas}: os documentos (dias) que formam
   * esta reserva. Ausente numa reserva lida direto do banco — nesse caso ela
   * é o próprio segmento ({@link segmentosDe}).
   */
  segmentos?: Reserva[];
}

/** Os documentos que formam a reserva: os segmentos, ou ela mesma. */
export function segmentosDe(reserva: Reserva): Reserva[] {
  return reserva.segmentos ?? [reserva];
}

/**
 * Maior duração de uma reserva, em dias do laboratório. Cada dia é um
 * documento, e alterar uma reserva cancela os dias antigos e cria os novos
 * numa escrita só — que o Firestore limita a 500 operações.
 */
export const MAXIMO_DIAS_RESERVA = 180;

/**
 * Divide o período nos dias do laboratório (Brasília): cada parte vai do
 * início, ou da meia-noite, até a meia-noite seguinte, ou o fim. Um período
 * que termina exatamente à meia-noite não ganha um dia vazio a mais.
 */
export function dividirPorDia(periodo: Periodo): Periodo[] {
  const partes: Periodo[] = [];
  let inicio = periodo.inicio;
  while (inicio.getTime() < periodo.fim.getTime()) {
    const meiaNoite = instanteNoLaboratorio(somarDias(dataNoLaboratorio(inicio), 1))!;
    const fim = meiaNoite.getTime() < periodo.fim.getTime() ? meiaNoite : periodo.fim;
    partes.push({ inicio, fim });
    inicio = fim;
  }
  return partes;
}

/** Situação da reserva inteira: ativa enquanto algum dia estiver ativo. */
function statusDoGrupo(segmentos: Reserva[]): StatusReserva {
  if (segmentos.some((s) => s.status === StatusReserva.ATIVA)) return StatusReserva.ATIVA;
  if (segmentos.some((s) => s.status === StatusReserva.FINALIZADA)) return StatusReserva.FINALIZADA;
  return StatusReserva.CANCELADA;
}

/**
 * Junta os segmentos de cada reserva de vários dias numa reserva só, para
 * exibir e para agir sobre ela (alterar, cancelar, finalizar). O período
 * exibido é o da reserva inteira (`grupoInicio`/`grupoFim`), mesmo que a
 * consulta tenha trazido só os dias que ainda não passaram. O `id` da
 * reserva agrupada é o `grupoId`. Reservas de um dia passam como estão,
 * com elas mesmas em `segmentos`.
 */
export function agruparReservas(reservas: Reserva[]): Reserva[] {
  const grupos = new Map<string, Reserva[]>();
  reservas.forEach((r, i) => {
    const chave = r.grupoId ?? r.id ?? `sem-id-${i}`;
    const lista = grupos.get(chave);
    if (lista) lista.push(r);
    else grupos.set(chave, [r]);
  });
  return [...grupos.values()]
    .map((lista) => {
      const segmentos = [...lista].sort((a, b) => a.horaInicio.getTime() - b.horaInicio.getTime());
      const primeiro = segmentos[0]!;
      if (!primeiro.grupoId) return { ...primeiro, segmentos };
      const inicio = primeiro.grupoInicio ?? primeiro.horaInicio;
      const fim =
        primeiro.grupoFim ?? new Date(Math.max(...segmentos.map((s) => s.horaFim.getTime())));
      return {
        ...primeiro,
        id: primeiro.grupoId,
        horaInicio: inicio,
        horaFim: fim,
        dataReserva: instanteNoLaboratorio(dataNoLaboratorio(inicio))!,
        dataFim: instanteNoLaboratorio(dataNoLaboratorio(new Date(fim.getTime() - 1)))!,
        status: statusDoGrupo(segmentos),
        segmentos,
      };
    })
    .sort((a, b) => a.horaInicio.getTime() - b.horaInicio.getTime());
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

export type MotivoPeriodoInvalido = "fim-antes-do-inicio" | "inicio-no-passado" | "longo-demais";

/**
 * Valida o período de uma reserva nova ou alterada (RF-07). Devolve o motivo
 * da recusa, ou `null` se o período é aceitável. Reservas de vários dias são
 * aceitas, até {@link MAXIMO_DIAS_RESERVA} dias.
 */
export function validarPeriodo(
  periodo: Periodo,
  agora: Date = new Date(),
): MotivoPeriodoInvalido | null {
  // Data inválida (NaN) passaria por todas as comparações abaixo, que dão
  // falso com NaN, e o período seria aceito sem nenhum dia.
  if (Number.isNaN(periodo.inicio.getTime()) || Number.isNaN(periodo.fim.getTime())) {
    return "fim-antes-do-inicio";
  }
  if (periodo.fim.getTime() <= periodo.inicio.getTime()) return "fim-antes-do-inicio";
  if (periodo.inicio.getTime() <= agora.getTime()) return "inicio-no-passado";
  if (dividirPorDia(periodo).length > MAXIMO_DIAS_RESERVA) return "longo-demais";
  return null;
}

/**
 * Reservas ativas que conflitam com o período (RF-07). `ignorarId` exclui a
 * própria reserva ao alterar o horário dela — todos os dias dela, quando é
 * uma reserva de vários dias (o id agrupado é o `grupoId`).
 */
export function reservasConflitantes(
  periodo: Periodo,
  reservas: Reserva[],
  ignorarId?: string,
): Reserva[] {
  const propria = (r: Reserva) =>
    ignorarId !== undefined && (r.id === ignorarId || r.grupoId === ignorarId);
  return reservas.filter(
    (r) =>
      r.status === StatusReserva.ATIVA &&
      !propria(r) &&
      haConflito(periodo.inicio, periodo.fim, r.horaInicio, r.horaFim),
  );
}

/**
 * Próximo instante, depois de `agora`, em que alguma reserva ativa começa ou
 * termina — quando o uso dela precisa ser aberto ou fechado (RF-09). Serve
 * para agendar a próxima conferência em vez de consultar o banco sem parar.
 */
export function proximaMudanca(reservas: Reserva[], agora: Date = new Date()): Date | undefined {
  const t = agora.getTime();
  const instantes = reservas
    .filter((r) => r.status === StatusReserva.ATIVA)
    .flatMap((r) => [r.horaInicio.getTime(), r.horaFim.getTime()])
    .filter((instante) => instante > t);
  return instantes.length > 0 ? new Date(Math.min(...instantes)) : undefined;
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
