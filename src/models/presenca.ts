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

import { instanteNoLaboratorio } from "@/models/fuso-laboratorio";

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
 * Momento da entrada, lendo as strings do Android no horário de Brasília; ou
 * `undefined` se a data estiver ausente ou malformada.
 */
export function momentoEntrada(presenca: PresencaLab): Date | undefined {
  return instanteNoLaboratorio(presenca.dataEntrada, presenca.horaEntrada);
}

/** Momento da saída, ou `undefined` enquanto não houver check-out. */
export function momentoSaida(presenca: PresencaLab): Date | undefined {
  return instanteNoLaboratorio(presenca.dataSaida, presenca.horaSaida);
}

/** Presenças mais recentes primeiro (sem data vão para o fim). */
export function ordenarPorEntradaDesc(presencas: PresencaLab[]): PresencaLab[] {
  const tempo = (p: PresencaLab) => momentoEntrada(p)?.getTime() ?? -Infinity;
  return [...presencas].sort((a, b) => tempo(b) - tempo(a));
}

/** Período aberto por padrão no relatório: os últimos 30 dias, como no Android. */
export const DIAS_PADRAO_RELATORIO = 30;

/** Maior período do relatório (RF-14): um ano, para não ler o banco inteiro. */
export const MAXIMO_DIAS_RELATORIO = 366;

/** Estatísticas agregadas do relatório (RF-14), calculadas como no Android. */
export function estatisticasPresencas(presencas: PresencaLab[]): {
  totalVisitas: number;
  membrosUnicos: number;
} {
  return {
    totalVisitas: presencas.length,
    membrosUnicos: new Set(presencas.map((p) => p.usuarioId)).size,
  };
}

/** Minutos entre entrada e saída; `undefined` sem check-out ou com datas ruins. */
export function duracaoMinutos(presenca: PresencaLab): number | undefined {
  const entrada = momentoEntrada(presenca);
  const saida = momentoSaida(presenca);
  if (!entrada || !saida || saida < entrada) return undefined;
  return Math.round((saida.getTime() - entrada.getTime()) / 60000);
}

/** Membros que aparecem nas presenças, para o filtro por membro, em ordem de nome. */
export function membrosDasPresencas(
  presencas: PresencaLab[],
): { usuarioId: string; nome: string }[] {
  const membros = new Map<string, string>();
  for (const p of presencas) {
    if (!membros.has(p.usuarioId)) membros.set(p.usuarioId, p.usuarioNome || p.usuarioEmail);
  }
  return [...membros]
    .map(([usuarioId, nome]) => ({ usuarioId, nome }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

/**
 * Linhas do relatório para exportação (RF-14): as colunas do CSV do Android
 * (`RelatorioPresencasActivity`) mais a data de saída e a duração, já que a
 * saída pode cair em outro dia.
 */
export function linhasRelatorio(presencas: PresencaLab[]): (string | number)[][] {
  return presencas.map((p) => [
    p.dataEntrada,
    p.horaEntrada,
    p.dataSaida,
    p.horaSaida,
    duracaoMinutos(p) ?? "",
    p.usuarioNome,
    p.usuarioEmail,
    p.status,
  ]);
}
