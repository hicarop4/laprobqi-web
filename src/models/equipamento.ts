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

/**
 * Filtra pelo nome, sem diferenciar maiúsculas nem acentos (RF-06). O Firestore
 * não faz busca textual parcial; com o volume de equipamentos de um laboratório
 * a filtragem em memória é suficiente e dispensa um serviço de busca.
 */
export function filtrarPorNome(equipamentos: Equipamento[], termo: string): Equipamento[] {
  const normalizar = (texto: string) =>
    texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const busca = normalizar(termo.trim());
  if (!busca) return equipamentos;
  return equipamentos.filter((e) => normalizar(e.nome).includes(busca));
}
