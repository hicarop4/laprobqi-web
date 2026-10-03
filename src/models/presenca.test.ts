import { describe, expect, it } from "vitest";

import {
  LOCAL_LABORATORIO,
  RAIO_MAXIMO_METROS,
  StatusPresenca,
  avaliarProximidade,
  dataLegada,
  distanciaEmMetros,
  horaLegada,
  momentoEntrada,
  momentoSaida,
  ordenarPorEntradaDesc,
  type PresencaLab,
} from "./presenca";

/** Ponto a `metros` ao norte do laboratório (1° de latitude ≈ 111.195 m). */
function aoNorte(metros: number) {
  return { ...LOCAL_LABORATORIO, latitude: LOCAL_LABORATORIO.latitude + metros / 111_195 };
}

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

describe("distanciaEmMetros (RF-04)", () => {
  it("é zero para o mesmo ponto", () => {
    expect(distanciaEmMetros(LOCAL_LABORATORIO, LOCAL_LABORATORIO)).toBeCloseTo(0);
  });

  it("mede ~111 m para 0,001° de latitude", () => {
    const norte = { ...LOCAL_LABORATORIO, latitude: LOCAL_LABORATORIO.latitude + 0.001 };
    expect(distanciaEmMetros(LOCAL_LABORATORIO, norte)).toBeGreaterThan(110);
    expect(distanciaEmMetros(LOCAL_LABORATORIO, norte)).toBeLessThan(112);
  });

  it("é simétrica", () => {
    const outro = { latitude: -20.7605, longitude: -42.8685 };
    expect(distanciaEmMetros(LOCAL_LABORATORIO, outro)).toBeCloseTo(
      distanciaEmMetros(outro, LOCAL_LABORATORIO),
    );
  });
});

describe("avaliarProximidade (RF-04)", () => {
  it("usa as coordenadas do app Android", () => {
    expect(LOCAL_LABORATORIO).toEqual({
      latitude: -20.761104530047522,
      longitude: -42.86504495256774,
    });
  });

  it("aceita até o limite de 50 m e recusa além dele", () => {
    expect(avaliarProximidade(aoNorte(RAIO_MAXIMO_METROS - 1)).permitido).toBe(true);
    expect(avaliarProximidade(aoNorte(RAIO_MAXIMO_METROS + 1)).permitido).toBe(false);
  });

  it("devolve a distância para a mensagem de erro", () => {
    expect(avaliarProximidade(aoNorte(300)).distancia).toBeCloseTo(300, 0);
  });
});

describe("strings legadas no fuso do laboratório", () => {
  it("grava a data e a hora de Brasília, não a do UTC", () => {
    // 01:30 UTC do dia 11 ainda é 22:30 do dia 10 em Brasília.
    const instante = new Date("2026-10-11T01:30:00Z");
    expect(dataLegada(instante)).toBe("2026-10-10");
    expect(horaLegada(instante)).toBe("22:30");
  });

  it("usa 24 h e completa com zero", () => {
    const instante = new Date("2026-03-05T12:07:00Z"); // 09:07 em Brasília
    expect(dataLegada(instante)).toBe("2026-03-05");
    expect(horaLegada(instante)).toBe("09:07");
  });
});

describe("momentoEntrada e momentoSaida", () => {
  it("preferem o Timestamp preciso gravado pela web", () => {
    const exato = new Date("2026-10-10T11:30:42Z");
    expect(momentoEntrada({ ...base, dataHoraEntrada: exato })).toBe(exato);
  });

  it("leem as strings do Android como horário de Brasília, em qualquer fuso do computador", () => {
    expect(momentoEntrada(base)?.toISOString()).toBe("2026-10-10T11:30:00.000Z");
    expect(momentoSaida(base)?.toISOString()).toBe("2026-10-10T15:00:00.000Z");
  });

  it("devolvem undefined sem data ou com data malformada", () => {
    expect(momentoEntrada({ ...base, dataEntrada: "" })).toBeUndefined();
    expect(momentoSaida({ ...base, dataSaida: "" })).toBeUndefined();
    expect(momentoEntrada({ ...base, dataEntrada: "10/10/2026" })).toBeUndefined();
  });
});

describe("ordenarPorEntradaDesc", () => {
  it("mistura documentos do Android e da web pela data real, mais recente primeiro", () => {
    const android = { ...base, id: "android", dataEntrada: "2026-10-09" };
    const web = { ...base, id: "web", dataHoraEntrada: new Date("2026-10-10T20:00:00Z") };
    const semData = { ...base, id: "sem-data", dataEntrada: "" };
    expect(ordenarPorEntradaDesc([android, semData, web]).map((p) => p.id)).toEqual([
      "web",
      "android",
      "sem-data",
    ]);
  });
});
