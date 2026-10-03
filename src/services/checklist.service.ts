import { repositorios } from "@/repositories";
import {
  CHECKLIST_PADRAO,
  MAXIMO_CARACTERES_ITEM,
  MAXIMO_ITENS_CHECKLIST,
  normalizarItensChecklist,
} from "@/models/checklist";
import type { ConfiguracaoRepository } from "@/repositories/configuracao.repository";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/** Checklist em vigor e se ele ainda é a lista provisória. */
export interface ChecklistVigente {
  itens: string[];
  provisorio: boolean;
}

export type MotivoChecklistInvalido = "vazio" | "itens-demais" | "item-longo";

/** Lista recusada ao salvar; `motivo` diz qual limite foi violado. */
export class ChecklistInvalidoError extends Error {
  constructor(readonly motivo: MotivoChecklistInvalido) {
    super(`Checklist inválido: ${motivo}.`);
    this.name = "ChecklistInvalidoError";
  }
}

function vigente(itens: string[] | null): ChecklistVigente {
  return itens && itens.length > 0
    ? { itens, provisorio: false }
    : { itens: [...CHECKLIST_PADRAO], provisorio: true };
}

/**
 * CAMADA DE LÓGICA DE NEGÓCIO do checklist de limpeza (caso de uso Registrar
 * presença). O Coordenador define os itens; até lá vale a lista provisória.
 */
export class ChecklistService {
  constructor(private readonly repo: ConfiguracaoRepository = repositorios.configuracoes) {}

  /** Checklist em vigor, a cada alteração (RNF-06). */
  escutar = (aoReceber: AoReceber<ChecklistVigente>, aoFalhar: AoFalhar): CancelarEscuta =>
    this.repo.escutarChecklist((itens) => aoReceber(vigente(itens)), aoFalhar);

  /** Leitura avulsa do checklist em vigor. */
  async obter(): Promise<ChecklistVigente> {
    return vigente(await this.repo.obterChecklist());
  }

  /**
   * Salva a lista do laboratório. Recusa em vez de cortar: um item truncado
   * em silêncio mudaria o que os alunos confirmam no check-out.
   *
   * @throws {ChecklistInvalidoError}
   */
  async salvar(itens: readonly string[], coordenadorId: string): Promise<string[]> {
    const lista = normalizarItensChecklist(itens);
    if (lista.length === 0) throw new ChecklistInvalidoError("vazio");
    if (lista.length > MAXIMO_ITENS_CHECKLIST) throw new ChecklistInvalidoError("itens-demais");
    if (lista.some((i) => i.length > MAXIMO_CARACTERES_ITEM)) {
      throw new ChecklistInvalidoError("item-longo");
    }
    await this.repo.salvarChecklist(lista, coordenadorId);
    return lista;
  }
}

export const checklistService = new ChecklistService();
