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
