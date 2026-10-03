/**
 * CAMADA DE DOMÍNIO — entidade PresencaLab (coleção Firestore `presencas_lab`).
 *
 * Esta é a coleção com o schema mais delicado do sistema. O Android grava datas
 * e horas como **strings** (`yyyy-MM-dd` e `HH:mm`), com precisão de minuto e
 * sem fuso — enquanto o RF-04 exige "armazenamento de timestamps precisos".
 *
 * Trocar o tipo desses campos quebraria o app Android em produção, que os lê com
 * `getString` (RNF-11). A solução é aditiva: os campos string são mantidos para
 * o Android, e campos Timestamp novos carregam a precisão que o RF-04 pede.
 * Ver `docs/FIREBASE.md`, seção 9.
 */

import type { ItemChecklist } from "@/models/checklist";

/** Situação de um registro de presença. */
export enum StatusPresenca {
  PRESENTE = "PRESENTE",
  SAIU = "SAIU",
}

/**
 * Coordenadas capturadas no check-in (RF-04). Campo NOVO: o Android valida a
 * proximidade mas não persiste onde o usuário estava, o que impede auditar a
 * validação depois. `precisao` é o raio de erro em metros informado pelo
 * navegador — relevante porque em desktops ele costuma ser alto.
 */
export interface Localizacao {
  latitude: number;
  longitude: number;
  precisao: number;
}

export interface PresencaLab {
  id?: string;
  usuarioId: string;
  usuarioNome: string;
  usuarioEmail: string;

  // --- Campos legados, mantidos para compatibilidade com o Android ---
  /** `yyyy-MM-dd`. */
  dataEntrada: string;
  /** `HH:mm`. */
  horaEntrada: string;
  /** `yyyy-MM-dd`; vazio enquanto não houve check-out. */
  dataSaida: string;
  /** `HH:mm`; vazio enquanto não houve check-out. */
  horaSaida: string;

  // --- Campos novos da versão web (RF-04) ---
  /** Instante exato do check-in. Ausente em documentos criados pelo Android. */
  dataHoraEntrada?: Date;
  /** Instante exato do check-out. */
  dataHoraSaida?: Date;
  /** Onde o usuário estava ao fazer check-in. */
  localizacaoEntrada?: Localizacao;
  /**
   * Checklist de limpeza confirmado no check-out (caso de uso Registrar
   * presença). Ausente em check-outs feitos pelo Android, que não tem checklist.
   */
  checklistLimpeza?: ItemChecklist[];

  status: StatusPresenca;
}

/** Raio máximo, em metros, para o check-in ser aceito (RF-04). */
export const RAIO_MAXIMO_METROS = 50;

/**
 * Centro do raio de check-in: as mesmas coordenadas do app Android
 * (`CheckInOutActivity.LAB_LATITUDE` / `LAB_LONGITUDE`), para as duas
 * plataformas aceitarem exatamente o mesmo lugar.
 */
export const LOCAL_LABORATORIO = {
  latitude: -20.761104530047522,
  longitude: -42.86504495256774,
} as const;

/**
 * Fuso do laboratório. As strings legadas (`dataEntrada`, `horaEntrada`...)
 * não guardam fuso: o Android as grava no horário do celular, que no
 * laboratório é o de Brasília. A web as grava sempre nesse fuso, mesmo que o
 * computador esteja configurado em outro, para o histórico não ficar com
 * horários deslocados entre as plataformas.
 */
export const FUSO_LABORATORIO = "America/Sao_Paulo";

/**
 * Distância em metros entre duas coordenadas (fórmula de Haversine). Usada para
 * validar a proximidade ao laboratório antes do check-in.
 */
export function distanciaEmMetros(
  a: Pick<Localizacao, "latitude" | "longitude">,
  b: Pick<Localizacao, "latitude" | "longitude">,
): number {
  const RAIO_TERRA_M = 6_371_000;
  const rad = (graus: number) => (graus * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLon = rad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * RAIO_TERRA_M * Math.asin(Math.sqrt(h));
}

/**
 * Distância até o laboratório e se ela permite o check-in (RF-04). A regra é a
 * mesma do Android: a posição informada precisa estar a até 50 m. A precisão
 * do navegador não entra na conta — aceitar "posição ± erro" deixaria um
 * computador com erro de 2 km fazer check-in de qualquer lugar do campus.
 */
export function avaliarProximidade(posicao: Pick<Localizacao, "latitude" | "longitude">): {
  distancia: number;
  permitido: boolean;
} {
  const distancia = distanciaEmMetros(posicao, LOCAL_LABORATORIO);
  return { distancia, permitido: distancia <= RAIO_MAXIMO_METROS };
}

/** Partes de um instante no fuso do laboratório. */
function partesNoFuso(instante: Date): Record<"ano" | "mes" | "dia" | "hora" | "minuto", string> {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSO_LABORATORIO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instante);
  const valor = (tipo: Intl.DateTimeFormatPartTypes) =>
    partes.find((p) => p.type === tipo)?.value ?? "";
  return {
    ano: valor("year"),
    mes: valor("month"),
    dia: valor("day"),
    hora: valor("hour"),
    minuto: valor("minute"),
  };
}

/** `yyyy-MM-dd` no fuso do laboratório — formato legado de `dataEntrada`/`dataSaida`. */
export function dataLegada(instante: Date): string {
  const { ano, mes, dia } = partesNoFuso(instante);
  return `${ano}-${mes}-${dia}`;
}

/** `HH:mm` no fuso do laboratório — formato legado de `horaEntrada`/`horaSaida`. */
export function horaLegada(instante: Date): string {
  const { hora, minuto } = partesNoFuso(instante);
  return `${hora}:${minuto}`;
}

/**
 * Lê as strings legadas como um instante no fuso do laboratório. Brasília não
 * tem horário de verão desde 2019, então o deslocamento é fixo em −03:00;
 * documentos anteriores a isso seriam lidos com uma hora de diferença no verão,
 * o que só afeta exibição.
 */
function instanteLegado(data: string, hora: string): Date | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return undefined;
  const horario = /^\d{2}:\d{2}$/.test(hora) ? hora : "00:00";
  const d = new Date(`${data}T${horario}:00-03:00`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/**
 * Momento da entrada, preferindo o Timestamp preciso e caindo para as strings
 * legadas quando ele não existe (documentos criados pelo Android).
 */
export function momentoEntrada(presenca: PresencaLab): Date | undefined {
  return presenca.dataHoraEntrada ?? instanteLegado(presenca.dataEntrada, presenca.horaEntrada);
}

/** Momento da saída, com o mesmo critério de {@link momentoEntrada}. */
export function momentoSaida(presenca: PresencaLab): Date | undefined {
  return presenca.dataHoraSaida ?? instanteLegado(presenca.dataSaida, presenca.horaSaida);
}

/** Presenças mais recentes primeiro (sem data vão para o fim). */
export function ordenarPorEntradaDesc(presencas: PresencaLab[]): PresencaLab[] {
  const tempo = (p: PresencaLab) => momentoEntrada(p)?.getTime() ?? -Infinity;
  return [...presencas].sort((a, b) => tempo(b) - tempo(a));
}
