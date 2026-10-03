import { repositorios } from "@/repositories";
import { checklistService, type ChecklistService } from "@/services/checklist.service";
import { checklistCompleto, type ItemChecklist } from "@/models/checklist";
import { avaliarProximidade, type Localizacao, type PresencaLab } from "@/models/presenca";
import type { Usuario } from "@/models/usuario";
import type { PresencaRepository } from "@/repositories/presenca.repository";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/** Caso de uso Registrar presença, 2a: "Você já possui um check-in ativo". */
export class CheckInAtivoError extends Error {
  constructor(readonly presenca: PresencaLab) {
    super("Já existe um check-in ativo.");
    this.name = "CheckInAtivoError";
  }
}

/** Caso de uso Registrar presença, 2b: fora do raio permitido. */
export class ForaDoRaioError extends Error {
  constructor(
    readonly distancia: number,
    readonly precisao: number,
  ) {
    super(`Fora do raio do laboratório (${Math.round(distancia)} m).`);
    this.name = "ForaDoRaioError";
  }
}

/** Caso de uso Registrar presença, 4b: "Nenhum check-in ativo encontrado". */
export class NenhumCheckInAtivoError extends Error {
  constructor() {
    super("Nenhum check-in ativo encontrado.");
    this.name = "NenhumCheckInAtivoError";
  }
}

/** Caso de uso Registrar presença, 4a: checklist incompleto. */
export class ChecklistIncompletoError extends Error {
  constructor() {
    super("Checklist de limpeza incompleto.");
    this.name = "ChecklistIncompletoError";
  }
}

/**
 * CAMADA DE LÓGICA DE NEGÓCIO da presença no laboratório (RF-04, RF-05).
 * Recebe a localização já obtida: ler o GPS é papel da apresentação, e assim
 * as regras podem ser testadas sem navegador.
 */
export class PresencaService {
  constructor(
    private readonly presencas: PresencaRepository = repositorios.presencas,
    private readonly checklist: Pick<ChecklistService, "obter"> = checklistService,
  ) {}

  /** Histórico do usuário, mais recente primeiro (RF-05, RNF-06). */
  escutarHistorico(
    usuarioId: string,
    aoReceber: AoReceber<PresencaLab[]>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta {
    return this.presencas.escutarPresencasDoUsuario(usuarioId, aoReceber, aoFalhar);
  }

  /**
   * Check-in (RF-04): exige estar a até 50 m do laboratório e não ter outro
   * check-in aberto (RF-05). A presença ativa é consultada no banco, não na
   * tela: o check-in pode ter sido feito pelo app Android ou em outra aba.
   *
   * @throws {ForaDoRaioError} | {CheckInAtivoError}
   */
  async fazerCheckIn(usuario: Usuario, localizacao: Localizacao): Promise<PresencaLab> {
    const { distancia, permitido } = avaliarProximidade(localizacao);
    if (!permitido) throw new ForaDoRaioError(distancia, localizacao.precisao);

    const ativa = await this.presencas.buscarPresencaAtiva(usuario.id);
    if (ativa) throw new CheckInAtivoError(ativa);

    return this.presencas.registrarEntrada({
      usuarioId: usuario.id,
      usuarioNome: usuario.nome,
      usuarioEmail: usuario.email,
      localizacao,
    });
  }

  /**
   * Check-out com o checklist de limpeza obrigatório. O checklist enviado é
   * conferido contra a lista em vigor: todos os itens dela precisam estar
   * marcados. Se o Coordenador mudou a lista com a janela aberta, o check-out
   * é recusado e a tela mostra a lista nova.
   *
   * @throws {ChecklistIncompletoError} | {NenhumCheckInAtivoError}
   */
  async fazerCheckOut(usuarioId: string, marcados: ItemChecklist[]): Promise<void> {
    const { itens } = await this.checklist.obter();
    const feitos = new Set(marcados.filter((m) => m.feito).map((m) => m.item));
    const confirmado: ItemChecklist[] = itens.map((item) => ({ item, feito: feitos.has(item) }));
    if (!checklistCompleto(confirmado)) throw new ChecklistIncompletoError();

    const ativa = await this.presencas.buscarPresencaAtiva(usuarioId);
    if (!ativa?.id) throw new NenhumCheckInAtivoError();

    await this.presencas.registrarSaida(ativa.id, confirmado);
  }
}

export const presencaService = new PresencaService();
