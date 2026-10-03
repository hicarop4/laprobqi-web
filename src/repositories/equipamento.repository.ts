import type { DadosEquipamento, Equipamento } from "@/models/equipamento";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/**
 * CAMADA DE ACESSO A DADOS — contrato (padrão Repository, RNF-08). Define O QUE
 * o sistema faz com os equipamentos, sem expor COMO os dados são persistidos.
 * Isso desacopla a lógica de negócio do banco e permite trocar a implementação
 * (hoje Firestore) sem afetar as camadas superiores.
 *
 * Parte da interface `EquipamentoRepository` do app Android, com os callbacks
 * do Java convertidos em Promises e escutas em tempo real. O status do
 * equipamento não é alterado por aqui: ao iniciar e encerrar um uso ele muda
 * junto com o registro de uso, numa só escrita (`UsoEquipamentoRepository`).
 */
export interface EquipamentoRepository {
  /** Cadastra um equipamento novo, disponível e fora de manutenção (RF-10). */
  criarEquipamento(dados: DadosEquipamento): Promise<Equipamento>;
  obterEquipamento(id: string): Promise<Equipamento | null>;
  /** Altera só nome, descrição e POP — nunca status nem data de criação. */
  atualizarDados(id: string, dados: DadosEquipamento): Promise<void>;
  excluirEquipamento(id: string): Promise<void>;
  bloquearParaManutencao(id: string, bloquear: boolean): Promise<void>;

  /** Lista completa, ordenada por nome, a cada alteração no banco (RNF-06). */
  escutarTodosEquipamentos(aoReceber: AoReceber<Equipamento[]>, aoFalhar: AoFalhar): CancelarEscuta;

  /** Um equipamento, a cada alteração; `null` se ele não existe (mais). */
  escutarEquipamento(
    id: string,
    aoReceber: AoReceber<Equipamento | null>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta;
}
