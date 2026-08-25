/**
 * CAMADA DE DOMÍNIO — entidade Reserva (coleção Firestore `reservas`).
 * Espelha o modelo `Reserva` do app Android. Referência de domínio; a
 * implementação completa do módulo de reservas (RF-07 a RF-09) segue o mesmo
 * molde do de equipamentos: modelo → repositório (interface) → Firestore →
 * service → componente.
 */
export interface Reserva {
  id?: string;
  equipamentoId: string;
  usuarioId: string;
  /** Início da reserva (epoch ms). */
  inicio: number;
  /** Término da reserva (epoch ms). */
  fim: number;
}
