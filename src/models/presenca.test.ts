import { describe, expect, it } from "vitest";

import { StatusPresenca, distanciaEmMetros, momentoEntrada, type PresencaLab } from "./presenca";

/** Ponto próximo ao laboratório; a latitude é a do app Android (CheckInOutActivity). */
const LAB = { latitude: -20.761104530047522, longitude: -42.86791 };

describe("distanciaEmMetros (RF-04)", () => {
  it("é zero para o mesmo ponto", () => {
    expect(distanciaEmMetros(LAB, LAB)).toBeCloseTo(0);
  });

  it("mede ~111 m para 0,001° de latitude", () => {
    const norte = { ...LAB, latitude: LAB.latitude + 0.001 };
    expect(distanciaEmMetros(LAB, norte)).toBeGreaterThan(110);
    expect(distanciaEmMetros(LAB, norte)).toBeLessThan(112);
  });

  it("é simétrica", () => {
    const outro = { latitude: -20.7605, longitude: -42.8685 };
    expect(distanciaEmMetros(LAB, outro)).toBeCloseTo(distanciaEmMetros(outro, LAB));
  });
});

describe("momentoEntrada", () => {
  const base: PresencaLab = {
    usuarioId: "u1",
    usuarioNome: "Ana",
    usuarioEmail: "ana@ufv.br",
    dataEntrada: "2026-10-10",
    horaEntrada: "08:30",
    dataSaida: "",
    horaSaida: "",
    status: StatusPresenca.PRESENTE,
  };

  it("prefere o Timestamp preciso gravado pela web", () => {
    const exato = new Date(2026, 9, 10, 8, 30, 42);
    expect(momentoEntrada({ ...base, dataHoraEntrada: exato })).toBe(exato);
  });

  it("cai para as strings legadas do Android", () => {
    const d = momentoEntrada(base);
    expect(d?.getHours()).toBe(8);
    expect(d?.getMinutes()).toBe(30);
  });

  it("devolve undefined sem data", () => {
    expect(momentoEntrada({ ...base, dataEntrada: "" })).toBeUndefined();
  });
});
