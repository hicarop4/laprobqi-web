import { repositorios } from "@/repositories";
import { MAXIMO_DIAS_RELATORIO } from "@/models/relatorio";
import { limitesDoPeriodo } from "@/models/fuso-laboratorio";
import type { MovimentacaoEstoque } from "@/models/movimentacao-estoque";
import type { LogReserva } from "@/models/log-reserva";
import type { MovimentacaoEstoqueRepository } from "@/repositories/movimentacao-estoque.repository";
import type { LogReservaRepository } from "@/repositories/log-reserva.repository";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/** Período fora do limite, ou com o fim antes do início. */
export class PeriodoRelatorioInvalidoError extends Error {
  constructor() {
    super(`Período inválido (máximo de ${MAXIMO_DIAS_RELATORIO} dias).`);
    this.name = "PeriodoRelatorioInvalidoError";
  }
}

/**
 * CAMADA DE LÓGICA DE NEGÓCIO — relatório do Coordenador: o histórico do
 * estoque e o das reservas e usos de equipamentos, por período (dias
 * `yyyy-MM-dd` do laboratório, inclusive).
 */
export class RelatorioService {
  constructor(
    private readonly movimentacoes: Pick<MovimentacaoEstoqueRepository, "escutarPorPeriodo"> = repositorios.movimentacoesEstoque,
    private readonly logs: Pick<LogReservaRepository, "escutarPorPeriodo"> = repositorios.logsReservas,
  ) {}

  periodoValido(inicio: string, fim: string): boolean {
    return limitesDoPeriodo(inicio, fim, MAXIMO_DIAS_RELATORIO) !== null;
  }

  private limites(inicio: string, fim: string) {
    const limites = limitesDoPeriodo(inicio, fim, MAXIMO_DIAS_RELATORIO);
    if (!limites) throw new PeriodoRelatorioInvalidoError();
    return limites;
  }

  /** @throws {PeriodoRelatorioInvalidoError} */
  escutarEstoque(
    inicio: string,
    fim: string,
    aoReceber: AoReceber<MovimentacaoEstoque[]>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta {
    const { de, ate } = this.limites(inicio, fim);
    return this.movimentacoes.escutarPorPeriodo(de, ate, aoReceber, aoFalhar);
  }

  /** @throws {PeriodoRelatorioInvalidoError} */
  escutarReservas(
    inicio: string,
    fim: string,
    aoReceber: AoReceber<LogReserva[]>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta {
    const { de, ate } = this.limites(inicio, fim);
    return this.logs.escutarPorPeriodo(de, ate, aoReceber, aoFalhar);
  }
}

export const relatorioService = new RelatorioService();
