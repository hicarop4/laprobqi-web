import { describe, expect, it } from "vitest";

import {
  StatusPresenca,
  duracaoMinutos,
  estatisticasPresencas,
  linhasRelatorio,
  membrosDasPresencas,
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

describe("estatisticasPresencas (RF-14)", () => {
  it("conta visitas e membros únicos", () => {
    const outra = { ...base, usuarioId: "u2" };
    expect(estatisticasPresencas([base, base, outra])).toEqual({ totalVisitas: 3, membrosUnicos: 2 });
    expect(estatisticasPresencas([])).toEqual({ totalVisitas: 0, membrosUnicos: 0 });
  });
});

describe("duracaoMinutos", () => {
  it("calcula a permanência, inclusive com saída em outro dia", () => {
    expect(duracaoMinutos(base)).toBe(210);
    expect(duracaoMinutos({ ...base, dataSaida: "2026-10-11", horaSaida: "08:30" })).toBe(1440);
  });

  it("fica indefinida sem check-out ou com saída antes da entrada", () => {
    expect(duracaoMinutos({ ...base, dataSaida: "", horaSaida: "" })).toBeUndefined();
    expect(duracaoMinutos({ ...base, horaSaida: "07:00" })).toBeUndefined();
  });
});

describe("membrosDasPresencas", () => {
  it("lista cada membro uma vez, em ordem de nome", () => {
    const bruno = { ...base, usuarioId: "u2", usuarioNome: "Bruno" };
    expect(membrosDasPresencas([bruno, base, bruno])).toEqual([
      { usuarioId: "u1", nome: "Ana" },
      { usuarioId: "u2", nome: "Bruno" },
    ]);
  });
});

describe("linhasRelatorio", () => {
  it("segue as colunas do CSV do Android, com saída e duração", () => {
    expect(linhasRelatorio([base])).toEqual([
      ["2026-10-10", "08:30", "2026-10-10", "12:00", 210, "Ana", "ana@ufv.br", "SAIU"],
    ]);
  });
});
