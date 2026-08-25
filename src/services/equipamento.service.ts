import { repositorios } from "@/repositories";
import { StatusEquipamento, type Equipamento, type NovoEquipamento } from "@/models/equipamento";
import type { EquipamentoRepository } from "@/repositories/equipamento.repository";

/**
 * CAMADA DE LÓGICA DE NEGÓCIO de equipamentos. Centraliza as regras do
 * laboratório (validações, transições de status) e orquestra o repositório.
 * A apresentação fala com o service; o service fala com o repositório. Assim a
 * UI nunca acessa o Firestore diretamente, e as regras ficam testáveis
 * isoladamente.
 */
export class EquipamentoService {
  constructor(private readonly repo: EquipamentoRepository = repositorios.equipamentos) {}

  listar(): Promise<Equipamento[]> {
    return this.repo.obterTodosEquipamentos();
  }

  listarDisponiveis(): Promise<Equipamento[]> {
    return this.repo.obterEquipamentosDisponiveis();
  }

  buscarPorNome(nome: string): Promise<Equipamento[]> {
    if (!nome.trim()) return this.listar();
    return this.repo.buscarEquipamentosPorNome(nome);
  }

  /** Cadastra um novo equipamento, já disponível (RF-10). */
  cadastrar(dados: NovoEquipamento): Promise<Equipamento> {
    if (!dados.nome.trim()) {
      throw new Error("O nome do equipamento é obrigatório.");
    }
    return this.repo.salvarEquipamento({
      ...dados,
      status: StatusEquipamento.DISPONIVEL,
      emManutencao: false,
    });
  }

  /** Coloca/retira o equipamento de manutenção (RF-10, exclusivo do Coordenador). */
  alternarManutencao(id: string, emManutencao: boolean): Promise<void> {
    return this.repo.bloquearParaManutencao(id, emManutencao);
  }
}

/** Instância padrão pronta para uso na camada de apresentação. */
export const equipamentoService = new EquipamentoService();
