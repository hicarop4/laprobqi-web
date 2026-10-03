import { repositorios } from "@/repositories";
import {
  CHECKLIST_PADRAO,
  DIAS_MEUS_ENVIOS,
  MAXIMO_CARACTERES_ITEM,
  MAXIMO_DIAS_CONSULTA,
  MAXIMO_ITENS_CHECKLIST,
  checklistCompleto,
  normalizarItensChecklist,
  type EnvioChecklist,
  type ItemChecklist,
} from "@/models/checklist";
import { limitesDoPeriodo } from "@/models/fuso-laboratorio";
import type { Usuario } from "@/models/usuario";
import type { ConfiguracaoRepository } from "@/repositories/configuracao.repository";
import type { EnvioChecklistRepository } from "@/repositories/envio-checklist.repository";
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

/** Envio com algum item da lista em vigor desmarcado. */
export class ChecklistIncompletoError extends Error {
  constructor() {
    super("Checklist de limpeza incompleto.");
    this.name = "ChecklistIncompletoError";
  }
}

/** Período de consulta inválido: datas malformadas, fim antes do início ou longo demais. */
export class PeriodoInvalidoError extends Error {
  constructor() {
    super(`Período inválido (máximo de ${MAXIMO_DIAS_CONSULTA} dias).`);
    this.name = "PeriodoInvalidoError";
  }
}

function vigente(itens: string[] | null): ChecklistVigente {
  return itens && itens.length > 0
    ? { itens, provisorio: false }
    : { itens: [...CHECKLIST_PADRAO], provisorio: true };
}

/**
 * CAMADA DE LÓGICA DE NEGÓCIO do checklist de limpeza. O Coordenador define
 * os itens (até lá vale a lista provisória); cada membro preenche e envia o
 * checklist ao terminar de usar o laboratório, e o Coordenador acompanha os
 * envios por período.
 */
export class ChecklistService {
  constructor(
    private readonly repo: ConfiguracaoRepository = repositorios.configuracoes,
    private readonly envios: EnvioChecklistRepository = repositorios.enviosChecklist,
  ) {}

  /** Checklist em vigor, a cada alteração (RNF-06). */
  escutar = (aoReceber: AoReceber<ChecklistVigente>, aoFalhar: AoFalhar): CancelarEscuta =>
    this.repo.escutarChecklist((itens) => aoReceber(vigente(itens)), aoFalhar);

  /** Leitura avulsa do checklist em vigor. */
  async obter(): Promise<ChecklistVigente> {
    return vigente(await this.repo.obterChecklist());
  }

  /**
   * Salva a lista do laboratório. Recusa em vez de cortar: um item truncado
   * em silêncio mudaria o que os alunos confirmam.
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

  /**
   * Registra o checklist preenchido. O que a tela enviou é conferido contra a
   * lista em vigor: todos os itens dela precisam estar marcados, e itens que
   * não estão nela são ignorados. Se o Coordenador mudou a lista com a tela
   * aberta, o envio é recusado e a pessoa vê a lista nova.
   *
   * @throws {ChecklistIncompletoError}
   */
  async enviar(usuario: Usuario, marcados: ItemChecklist[]): Promise<ItemChecklist[]> {
    const { itens } = await this.obter();
    const feitos = new Set(marcados.filter((m) => m.feito).map((m) => m.item));
    const confirmado = itens.map((item) => ({ item, feito: feitos.has(item) }));
    if (!checklistCompleto(confirmado)) throw new ChecklistIncompletoError();

    await this.envios.registrar({
      usuarioId: usuario.id,
      usuarioNome: usuario.nome,
      usuarioEmail: usuario.email,
      itens: confirmado,
    });
    return confirmado;
  }

  /** Envios do próprio membro nos últimos 30 dias, mais recentes primeiro (RNF-06). */
  escutarMeusEnvios(
    usuarioId: string,
    aoReceber: AoReceber<EnvioChecklist[]>,
    aoFalhar: AoFalhar,
    agora: Date = new Date(),
  ): CancelarEscuta {
    const desde = new Date(agora.getTime() - DIAS_MEUS_ENVIOS * 24 * 60 * 60 * 1000);
    return this.envios.escutarDoUsuario(usuarioId, desde, aoReceber, aoFalhar);
  }

  /**
   * Envios de todos entre os dias `inicio` e `fim` (`yyyy-MM-dd`, inclusive),
   * no horário do laboratório. Exclusivo do Coordenador.
   *
   * @throws {PeriodoInvalidoError}
   */
  escutarEnviosDoPeriodo(
    inicio: string,
    fim: string,
    aoReceber: AoReceber<EnvioChecklist[]>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta {
    const limites = limitesDoPeriodo(inicio, fim, MAXIMO_DIAS_CONSULTA);
    if (!limites) throw new PeriodoInvalidoError();
    return this.envios.escutarPorPeriodo(limites.de, limites.ate, aoReceber, aoFalhar);
  }
}

export const checklistService = new ChecklistService();
