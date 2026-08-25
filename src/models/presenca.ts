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

  status: StatusPresenca;
}

/** Raio máximo, em metros, para o check-in ser aceito (RF-04). */
export const RAIO_MAXIMO_METROS = 50;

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
 * Momento da entrada, preferindo o Timestamp preciso e caindo para as strings
 * legadas quando ele não existe (documentos criados pelo Android).
 */
export function momentoEntrada(presenca: PresencaLab): Date | undefined {
  if (presenca.dataHoraEntrada) return presenca.dataHoraEntrada;
  if (!presenca.dataEntrada) return undefined;
  const d = new Date(`${presenca.dataEntrada}T${presenca.horaEntrada || "00:00"}`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}
