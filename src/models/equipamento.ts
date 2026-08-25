/**
 * CAMADA DE DOMÍNIO — entidade Equipamento (coleção Firestore `equipamentos`).
 * Espelha o modelo `Equipamento` e o enum `StatusEquipamento` do app Android.
 */

/** Status de um equipamento. Persistido no Firestore como string. */
export enum StatusEquipamento {
  DISPONIVEL = "DISPONIVEL",
  RESERVADO = "RESERVADO",
  EM_USO = "EM_USO",
}

export interface Equipamento {
  /** ID do documento no Firestore. Ausente antes da persistência. */
  id?: string;
  nome: string;
  descricao: string;
  status: StatusEquipamento;
  /** Bloqueado para manutenção pelo Coordenador (RF-10). */
  emManutencao: boolean;
  /** Link para o POP específico do equipamento (RF-10). */
  linkPop?: string;
  /** Epoch em milissegundos, como string (compatibilidade com o Android). */
  dataCriacao?: string;
}

/** Dados necessários para criar um novo equipamento (sem campos gerados). */
export type NovoEquipamento = Pick<Equipamento, "nome" | "descricao"> &
  Partial<Pick<Equipamento, "linkPop">>;

/** Rótulos legíveis para exibição na interface. */
export const ROTULOS_STATUS_EQUIPAMENTO: Record<StatusEquipamento, string> = {
  [StatusEquipamento.DISPONIVEL]: "Disponível",
  [StatusEquipamento.RESERVADO]: "Reservado",
  [StatusEquipamento.EM_USO]: "Em Uso",
};
