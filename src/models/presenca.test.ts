import { describe, expect, it } from "vitest";

import {
  StatusPresenca,
  momentoEntrada,
  momentoSaida,
  ordenarPorEntradaDesc,
  type PresencaLab,
} from "./presenca";

const base: PresencaLab = {
  usuarioId: "u1",
  usuarioNome: "Ana",
  usuarioEmail: "ana@ufv.br",
  dataEntrada: "2026-10-10",
  horaEntrada: "08:30",
  dataSaida: "2026-10-10",
  horaSaida: "12:00",
  status: StatusPresenca.SAIU,
};

describe("momentoEntrada e momentoSaida", () => {
  it("leem as strings do Android como horário de Brasília, em qualquer fuso do computador", () => {
    expect(momentoEntrada(base)?.toISOString()).toBe("2026-10-10T11:30:00.000Z");
    expect(momentoSaida(base)?.toISOString()).toBe("2026-10-10T15:00:00.000Z");
  });

  it("devolvem undefined sem data ou com data malformada", () => {
    expect(momentoEntrada({ ...base, dataEntrada: "" })).toBeUndefined();
    expect(momentoSaida({ ...base, dataSaida: "" })).toBeUndefined();
    expect(momentoEntrada({ ...base, dataEntrada: "10/10/2026" })).toBeUndefined();
  });

  it("assumem meia-noite quando a hora está malformada", () => {
    expect(momentoEntrada({ ...base, horaEntrada: "8h" })?.toISOString()).toBe(
      "2026-10-10T03:00:00.000Z",
    );
  });
});

describe("ordenarPorEntradaDesc", () => {
  it("ordena pela data real, mais recente primeiro, e manda os sem data para o fim", () => {
    const antiga = { ...base, id: "antiga", dataEntrada: "2026-10-09" };
    const tarde = { ...base, id: "tarde", horaEntrada: "17:00" };
    const semData = { ...base, id: "sem-data", dataEntrada: "" };
    expect(ordenarPorEntradaDesc([antiga, semData, base, tarde]).map((p) => p.id ?? "base")).toEqual([
      "tarde",
      "base",
      "antiga",
      "sem-data",
    ]);
  });
});
