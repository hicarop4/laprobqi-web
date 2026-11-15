import type { LogReserva } from "@/models/log-reserva";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/**
 * CAMADA DE ACESSO A DADOS — auditoria de reservas (`logs_reservas`). Só
 * acrescenta: cada evento vira uma entrada nova, como no Android.
 */
export interface LogReservaRepository {
  registrar(log: LogReserva): Promise<void>;

  /**
   * Eventos com `dataHoraReserva` no intervalo `[de, ate)`, do mais recente
   * para o mais antigo (RNF-05). Inclui os gravados pelo app Android.
   */
  escutarPorPeriodo(
    de: Date,
    ate: Date,
    aoReceber: AoReceber<LogReserva[]>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta;
}
