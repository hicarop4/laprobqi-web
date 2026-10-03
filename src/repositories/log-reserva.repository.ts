import type { LogReserva } from "@/models/log-reserva";

/**
 * CAMADA DE ACESSO A DADOS — auditoria de reservas (`logs_reservas`). Só
 * acrescenta: cada evento vira uma entrada nova, como no Android.
 */
export interface LogReservaRepository {
  registrar(log: LogReserva): Promise<void>;
}
