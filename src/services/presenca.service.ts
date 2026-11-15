import { repositorios } from "@/repositories";
import { limitesDoPeriodo } from "@/models/fuso-laboratorio";
import { MAXIMO_DIAS_RELATORIO, type PresencaLab } from "@/models/presenca";
import type { PresencaRepository } from "@/repositories/presenca.repository";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/** Período com fim antes do início, data inválida ou mais longo que o permitido. */
export class PeriodoRelatorioInvalidoError extends Error {
  constructor() {
    super(`Período inválido (máximo de ${MAXIMO_DIAS_RELATORIO} dias).`);
    this.name = "PeriodoRelatorioInvalidoError";
  }
}

/**
 * CAMADA DE LÓGICA DE NEGÓCIO do relatório de presenças (RF-14), exclusivo do
 * Coordenador. A web não registra presença — ver `models/presenca.ts`.
 */
export class PresencaService {
  constructor(private readonly repo: PresencaRepository = repositorios.presencas) {}

  /** Verdadeiro se o período pode ser consultado. */
  periodoValido(inicio: string, fim: string): boolean {
    return limitesDoPeriodo(inicio, fim, MAXIMO_DIAS_RELATORIO) !== null;
  }

  /**
   * Presenças com entrada entre os dias `inicio` e `fim` (inclusive), da mais
   * recente para a mais antiga.
   *
   * @throws {PeriodoRelatorioInvalidoError}
   */
  escutarPeriodo(
    inicio: string,
    fim: string,
    aoReceber: AoReceber<PresencaLab[]>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta {
    if (!this.periodoValido(inicio, fim)) throw new PeriodoRelatorioInvalidoError();
    return this.repo.escutarPorPeriodo(inicio, fim, aoReceber, aoFalhar);
  }
}

export const presencaService = new PresencaService();
