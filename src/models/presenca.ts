/**
 * CAMADA DE DOMÍNIO — entidade PresencaLab (coleção Firestore `presencas_lab`).
 *
 * A web NÃO registra presença: check-in e check-out continuam só no app
 * Android. Um navegador não consegue confirmar que a pessoa estava de fato no
 * laboratório — em computadores a posição vem da rede, com centenas de metros
 * de erro —, e um registro que não comprova presença não tem valor. A web só
 * LÊ estes documentos, para o relatório de presenças do Coordenador (RF-14).
 *
 * O Android grava datas e horas como **strings** (`yyyy-MM-dd` e `HH:mm`), no
 * horário do celular. Ver `docs/FIREBASE.md`, seção 5.
 */

/** Situação de um registro de presença. */
export enum StatusPresenca {
  PRESENTE = "PRESENTE",
  SAIU = "SAIU",
}

export interface PresencaLab {
  id?: string;
  usuarioId: string;
  usuarioNome: string;
  usuarioEmail: string;
  /** `yyyy-MM-dd`. */
  dataEntrada: string;
  /** `HH:mm`. */
  horaEntrada: string;
  /** `yyyy-MM-dd`; vazio enquanto não houve check-out. */
  dataSaida: string;
  /** `HH:mm`; vazio enquanto não houve check-out. */
  horaSaida: string;
  status: StatusPresenca;
}

/**
 * Fuso do laboratório. As strings do Android não guardam fuso: são o horário
 * do celular, que no laboratório é o de Brasília. Também é o fuso em que a web
 * exibe datas e horas, para um registro das 8h aparecer como 8h para todos.
 */
export const FUSO_LABORATORIO = "America/Sao_Paulo";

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

/**
 * `yyyy-MM-dd` no fuso do laboratório. É o formato de `dataEntrada`, então
 * serve para montar o filtro de período do relatório (RF-14) e para o seed
 * gravar dados como o Android grava.
 */
export function dataLegada(instante: Date): string {
  const { ano, mes, dia } = partesNoFuso(instante);
  return `${ano}-${mes}-${dia}`;
}

/** `HH:mm` no fuso do laboratório — formato de `horaEntrada`/`horaSaida`. */
export function horaLegada(instante: Date): string {
  const { hora, minuto } = partesNoFuso(instante);
  return `${hora}:${minuto}`;
}

/**
 * Lê as strings do Android como um instante no fuso do laboratório. Brasília
 * não tem horário de verão desde 2019, então o deslocamento é fixo em −03:00;
 * registros anteriores a isso seriam lidos com uma hora de diferença no verão,
 * o que só afeta a exibição.
 */
function instanteLegado(data: string, hora: string): Date | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return undefined;
  const horario = /^\d{2}:\d{2}$/.test(hora) ? hora : "00:00";
  const d = new Date(`${data}T${horario}:00-03:00`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/** Momento da entrada, ou `undefined` se a data estiver ausente ou malformada. */
export function momentoEntrada(presenca: PresencaLab): Date | undefined {
  return instanteLegado(presenca.dataEntrada, presenca.horaEntrada);
}

/** Momento da saída, ou `undefined` enquanto não houver check-out. */
export function momentoSaida(presenca: PresencaLab): Date | undefined {
  return instanteLegado(presenca.dataSaida, presenca.horaSaida);
}

/** Presenças mais recentes primeiro (sem data vão para o fim). */
export function ordenarPorEntradaDesc(presencas: PresencaLab[]): PresencaLab[] {
  const tempo = (p: PresencaLab) => momentoEntrada(p)?.getTime() ?? -Infinity;
  return [...presencas].sort((a, b) => tempo(b) - tempo(a));
}
