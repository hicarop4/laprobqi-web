/**
 * CAMADA DE DOMÍNIO — datas no fuso do laboratório.
 *
 * O LaProBqi funciona em Viçosa, e "hoje", "dia 10" ou "8h" significam o
 * horário de Brasília para todo mundo, qualquer que seja o fuso configurado no
 * computador de quem usa. É também o fuso das strings que o app Android grava
 * (`yyyy-MM-dd`, `HH:mm`), que não guardam fuso nenhum.
 */
export const FUSO_LABORATORIO = "America/Sao_Paulo";

/**
 * Brasília não tem horário de verão desde 2019, então o deslocamento é fixo.
 * Datas anteriores a isso seriam lidas com uma hora de diferença no verão, o
 * que só afeta exibição.
 */
const DESLOCAMENTO = "-03:00";

const DIA_MS = 24 * 60 * 60 * 1000;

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

/** `yyyy-MM-dd` no fuso do laboratório. */
export function dataNoLaboratorio(instante: Date): string {
  const { ano, mes, dia } = partesNoFuso(instante);
  return `${ano}-${mes}-${dia}`;
}

/** `HH:mm` no fuso do laboratório. */
export function horaNoLaboratorio(instante: Date): string {
  const { hora, minuto } = partesNoFuso(instante);
  return `${hora}:${minuto}`;
}

/**
 * Instante correspondente a uma data (`yyyy-MM-dd`) e hora (`HH:mm`) do
 * laboratório. Hora ausente ou malformada vale meia-noite; data malformada
 * devolve `undefined`.
 */
export function instanteNoLaboratorio(data: string, hora = "00:00"): Date | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return undefined;
  const horario = /^\d{2}:\d{2}$/.test(hora) ? hora : "00:00";
  const d = new Date(`${data}T${horario}:00${DESLOCAMENTO}`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/** Soma (ou subtrai) dias a uma data `yyyy-MM-dd` do laboratório. */
export function somarDias(data: string, dias: number): string {
  // Meio-dia evita qualquer borda de virada de dia na conversão.
  const base = instanteNoLaboratorio(data, "12:00");
  if (!base) throw new Error(`Data inválida: ${data}`);
  return dataNoLaboratorio(new Date(base.getTime() + dias * DIA_MS));
}

/**
 * Intervalo `[de, ate)` que cobre os dias `inicio` a `fim` inteiros, do
 * primeiro minuto de `inicio` até o fim de `fim`. Devolve `null` se alguma
 * data for inválida, se o fim vier antes do início ou se o período passar de
 * `maximoDias` — consultas longas demais leriam o banco inteiro.
 */
export function limitesDoPeriodo(
  inicio: string,
  fim: string,
  maximoDias: number,
): { de: Date; ate: Date } | null {
  const de = instanteNoLaboratorio(inicio);
  const ultimoDia = instanteNoLaboratorio(fim);
  if (!de || !ultimoDia || ultimoDia < de) return null;
  const ate = new Date(ultimoDia.getTime() + DIA_MS);
  if (ate.getTime() - de.getTime() > maximoDias * DIA_MS) return null;
  return { de, ate };
}

/**
 * Valor para um `<input type="datetime-local">` (`yyyy-MM-ddTHH:mm`), no
 * horário do laboratório. O campo não guarda fuso; sem esta conversão, um
 * computador em outro fuso mostraria e gravaria horários deslocados.
 */
export function paraCampoDataHora(instante: Date): string {
  return `${dataNoLaboratorio(instante)}T${horaNoLaboratorio(instante)}`;
}

/** Lê o valor de um `datetime-local` como horário do laboratório. */
export function deCampoDataHora(valor: string): Date | undefined {
  const [data, hora] = valor.split("T");
  if (!data || !hora) return undefined;
  return instanteNoLaboratorio(data, hora.slice(0, 5));
}
