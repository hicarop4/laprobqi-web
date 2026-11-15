/**
 * CAMADA DE DOMÍNIO — solicitação de perfil Coordenador (coleção Firestore
 * `solicitacoes_coordenador`, RF-15). Espelha `SolicitacaoCoordenador` do app
 * Android.
 *
 * No Android, quem escolhe "Coordenador" no autocadastro não ganha o perfil na
 * hora: fica uma solicitação pendente, e, depois de aprovada, a pessoa se
 * cadastra de novo e o perfil sai como Coordenador. Na web não há
 * autocadastro, então a aprovação já promove quem tiver conta com aquele
 * e-mail.
 */

export enum StatusSolicitacao {
  PENDENTE = "PENDENTE",
  APROVADA = "APROVADA",
  REJEITADA = "REJEITADA",
}

export interface SolicitacaoCoordenador {
  id: string;
  nome: string;
  email: string;
  status: StatusSolicitacao;
  /** O Android grava como string com o epoch em milissegundos. */
  dataSolicitacao?: Date;
  coordenadorAprovadorNome?: string;
  dataAprovacao?: Date;
  motivoRejeicao?: string;
}

/** Coordenador que decide a solicitação, gravado junto com a decisão. */
export interface Decisor {
  id: string;
  nome: string;
}

/**
 * Lê as datas do Android: string com o epoch em ms
 * (`String.valueOf(System.currentTimeMillis())`). Número também é aceito.
 */
export function lerEpoch(valor: unknown): Date | undefined {
  const ms = typeof valor === "string" && /^\d+$/.test(valor) ? Number(valor) : valor;
  if (typeof ms !== "number" || !Number.isFinite(ms)) return undefined;
  return new Date(ms);
}

/** Data no formato que o Android grava: epoch em ms, como string. */
export function paraEpoch(instante: Date): string {
  return String(instante.getTime());
}

/** Pendentes, da mais antiga para a mais nova: quem pediu antes é atendido antes. */
export function ordenarPorSolicitacao(
  solicitacoes: SolicitacaoCoordenador[],
): SolicitacaoCoordenador[] {
  const tempo = (s: SolicitacaoCoordenador) => s.dataSolicitacao?.getTime() ?? Infinity;
  return [...solicitacoes].sort((a, b) => tempo(a) - tempo(b));
}
