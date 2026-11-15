import { describe, expect, it } from "vitest";

import {
  deCampoDataHora,
  dataNoLaboratorio,
  horaNoLaboratorio,
  instanteNoLaboratorio,
  limitesDoPeriodo,
  paraCampoDataHora,
  somarDias,
} from "./fuso-laboratorio";

describe("dataNoLaboratorio e horaNoLaboratorio", () => {
  it("usam o horário de Brasília, não o do UTC", () => {
    // 01:30 UTC do dia 11 ainda é 22:30 do dia 10 em Brasília.
    const instante = new Date("2026-10-11T01:30:00Z");
    expect(dataNoLaboratorio(instante)).toBe("2026-10-10");
    expect(horaNoLaboratorio(instante)).toBe("22:30");
  });

  it("usam 24 h e completam com zero", () => {
    const instante = new Date("2026-03-05T12:07:00Z"); // 09:07 em Brasília
    expect(dataNoLaboratorio(instante)).toBe("2026-03-05");
    expect(horaNoLaboratorio(instante)).toBe("09:07");
  });
});

describe("instanteNoLaboratorio", () => {
  it("lê data e hora como horário de Brasília", () => {
    expect(instanteNoLaboratorio("2026-10-10", "08:30")?.toISOString()).toBe(
      "2026-10-10T11:30:00.000Z",
    );
  });

  it("assume meia-noite sem hora ou com hora malformada", () => {
    expect(instanteNoLaboratorio("2026-10-10")?.toISOString()).toBe("2026-10-10T03:00:00.000Z");
    expect(instanteNoLaboratorio("2026-10-10", "8h")?.toISOString()).toBe(
      "2026-10-10T03:00:00.000Z",
    );
  });

  it("recusa data malformada", () => {
    expect(instanteNoLaboratorio("10/10/2026")).toBeUndefined();
    expect(instanteNoLaboratorio("")).toBeUndefined();
  });
});

describe("somarDias", () => {
  it("atravessa mês e ano", () => {
    expect(somarDias("2026-10-31", 1)).toBe("2026-11-01");
    expect(somarDias("2027-01-01", -1)).toBe("2026-12-31");
    expect(somarDias("2026-10-10", -30)).toBe("2026-09-10");
  });
});

describe("limitesDoPeriodo", () => {
  it("cobre os dias inteiros, do início até o fim do último dia", () => {
    const limites = limitesDoPeriodo("2026-10-01", "2026-10-07", 92);
    expect(limites?.de.toISOString()).toBe("2026-10-01T03:00:00.000Z");
    expect(limites?.ate.toISOString()).toBe("2026-10-08T03:00:00.000Z");
  });

  it("aceita um único dia", () => {
    const limites = limitesDoPeriodo("2026-10-10", "2026-10-10", 92);
    expect(limites && limites.ate.getTime() - limites.de.getTime()).toBe(24 * 60 * 60 * 1000);
  });

  it("recusa fim antes do início, datas inválidas e período longo demais", () => {
    expect(limitesDoPeriodo("2026-10-10", "2026-10-09", 92)).toBeNull();
    expect(limitesDoPeriodo("ontem", "2026-10-09", 92)).toBeNull();
    expect(limitesDoPeriodo("2026-01-01", "2026-12-31", 92)).toBeNull();
    expect(limitesDoPeriodo("2026-10-01", "2026-12-31", 92)).not.toBeNull();
  });
});

describe("paraCampoDataHora e deCampoDataHora", () => {
  it("convertem ida e volta no horário do laboratório", () => {
    const instante = new Date("2026-10-10T17:30:00Z"); // 14:30 em Brasília
    expect(paraCampoDataHora(instante)).toBe("2026-10-10T14:30");
    expect(deCampoDataHora("2026-10-10T14:30")?.toISOString()).toBe(instante.toISOString());
  });

  it("aceita segundos no campo e recusa valor incompleto", () => {
    expect(deCampoDataHora("2026-10-10T14:30:59")?.toISOString()).toBe("2026-10-10T17:30:00.000Z");
    expect(deCampoDataHora("2026-10-10")).toBeUndefined();
    expect(deCampoDataHora("")).toBeUndefined();
  });
});
