import { describe, expect, it } from "vitest";

import { PeriodoRelatorioInvalidoError, RelatorioService } from "./relatorio.service";

describe("RelatorioService", () => {
  it("consulta o histórico do estoque do primeiro minuto do início até o fim do último dia", () => {
    const pedidos: [Date, Date][] = [];
    const service = new RelatorioService(
      {
        escutarPorPeriodo: (de, ate) => {
          pedidos.push([de, ate]);
          return () => {};
        },
      },
      { escutarPorPeriodo: () => () => {} },
    );
    service.escutarEstoque("2026-11-01", "2026-11-14", () => {}, () => {});
    expect(pedidos[0][0].toISOString()).toBe("2026-11-01T03:00:00.000Z");
    expect(pedidos[0][1].toISOString()).toBe("2026-11-15T03:00:00.000Z");
  });

  it("recusa período invertido ou maior que um ano, sem consultar o banco", () => {
    const service = new RelatorioService(
      { escutarPorPeriodo: () => { throw new Error("não devia consultar"); } },
      { escutarPorPeriodo: () => { throw new Error("não devia consultar"); } },
    );
    expect(service.periodoValido("2026-11-14", "2026-11-01")).toBe(false);
    expect(service.periodoValido("2025-01-01", "2026-11-14")).toBe(false);
    expect(() => service.escutarReservas("2026-11-14", "2026-11-01", () => {}, () => {})).toThrow(
      PeriodoRelatorioInvalidoError,
    );
  });
});
