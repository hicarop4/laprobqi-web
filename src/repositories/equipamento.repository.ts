import type { Equipamento, StatusEquipamento } from "@/models/equipamento";

/**
 * CAMADA DE ACESSO A DADOS — contrato (padrão Repository, RNF-08). Define O QUE
 * o sistema faz com os equipamentos, sem expor COMO os dados são persistidos.
 * Isso desacopla a lógica de negócio do banco e permite trocar a implementação
 * (hoje Firestore) sem afetar as camadas superiores.
 *
 * Espelha a interface `EquipamentoRepository` do app Android; os
 * callbacks/listeners do Java foram convertidos em Promises (async/await).
 */
export interface EquipamentoRepository {
  // CRUD básico
  salvarEquipamento(equipamento: Equipamento): Promise<Equipamento>;
  obterEquipamento(id: string): Promise<Equipamento | null>;
  obterTodosEquipamentos(): Promise<Equipamento[]>;
  atualizarEquipamento(equipamento: Equipamento): Promise<void>;
  excluirEquipamento(id: string): Promise<void>;

  // Consultas específicas (RF-06)
  obterEquipamentosDisponiveis(): Promise<Equipamento[]>;
  buscarEquipamentosPorNome(nome: string): Promise<Equipamento[]>;

  // Mudança de estado (RF-09, RF-10)
  atualizarStatusEquipamento(id: string, novoStatus: StatusEquipamento): Promise<void>;
  bloquearParaManutencao(id: string, bloquear: boolean): Promise<void>;
}
