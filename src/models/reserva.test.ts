import { describe, expect, it } from "vitest";

import {
  ANTECEDENCIA_MINIMA_MS,
  StatusReserva,
  haConflito,
  paraData,
  podeAlterar,
  reservasConflitantes,
  situacaoNoMomento,
  validarPeriodo,
  type Reserva,
} from "./reserva";

const h = (hora: number) => new Date(2026, 9, 10, hora);

function reserva(inicio: Date, status = StatusReserva.ATIVA): Reserva {
  return {
    equipamentoId: "e1",
    equipamentoNome: "Autoclave",
    usuarioId: "u1",
    usuarioNome: "Ana",
    dataReserva: inicio,
    dataFim: inicio,
    horaInicio: inicio,
    horaFim: new Date(inicio.getTime() + 60 * 60 * 1000),
    status,
  };
}

describe("haConflito (RF-07)", () => {
  it("detecta sobreposição parcial", () => {
    expect(haConflito(h(9), h(11), h(10), h(12))).toBe(true);
  });

  it("detecta um período contido no outro", () => {
    expect(haConflito(h(8), h(18), h(10), h(11))).toBe(true);
  });

  it("não conflita quando um termina exatamente quando o outro começa", () => {
    expect(haConflito(h(9), h(12), h(12), h(14))).toBe(false);
  });

  it("detecta conflito em reservas que atravessam dias", () => {
    const inicio = new Date(2026, 9, 10, 18);
    const fim = new Date(2026, 9, 12, 8);
    expect(haConflito(inicio, fim, new Date(2026, 9, 11, 9), new Date(2026, 9, 11, 10))).toBe(
      true,
    );
  });
});

describe("podeAlterar (RF-08)", () => {
  const agora = h(8);

  it("permite com mais de 2 horas de antecedência", () => {
    const inicio = new Date(agora.getTime() + ANTECEDENCIA_MINIMA_MS + 60_000);
    expect(podeAlterar(reserva(inicio), agora)).toBe(true);
  });

  it("recusa com exatamente 2 horas de antecedência", () => {
    const inicio = new Date(agora.getTime() + ANTECEDENCIA_MINIMA_MS);
    expect(podeAlterar(reserva(inicio), agora)).toBe(false);
  });

  it("recusa reserva que não está ativa", () => {
    expect(podeAlterar(reserva(h(20), StatusReserva.CANCELADA), agora)).toBe(false);
  });
});

describe("paraData", () => {
  it("aceita Timestamp do Firestore (qualquer objeto com toDate)", () => {
    const data = h(10);
    expect(paraData({ toDate: () => data })).toBe(data);
  });

  it("aceita string legada e rejeita string inválida", () => {
    expect(paraData("2026-10-10T10:00:00")?.getHours()).toBe(10);
    expect(paraData("não é data")).toBeUndefined();
  });

  it("devolve undefined para ausente", () => {
    expect(paraData(null)).toBeUndefined();
    expect(paraData(undefined)).toBeUndefined();
  });
});

describe("validarPeriodo (RF-07)", () => {
  const agora = h(8);

  it("aceita período futuro com fim depois do início, inclusive em vários dias", () => {
    expect(validarPeriodo({ inicio: h(9), fim: h(10) }, agora)).toBeNull();
    expect(validarPeriodo({ inicio: h(9), fim: new Date(2026, 9, 12, 9) }, agora)).toBeNull();
  });

  it("recusa fim igual ou anterior ao início", () => {
    expect(validarPeriodo({ inicio: h(10), fim: h(10) }, agora)).toBe("fim-antes-do-inicio");
    expect(validarPeriodo({ inicio: h(10), fim: h(9) }, agora)).toBe("fim-antes-do-inicio");
  });

  it("recusa início no passado ou agora", () => {
    expect(validarPeriodo({ inicio: h(8), fim: h(9) }, agora)).toBe("inicio-no-passado");
    expect(validarPeriodo({ inicio: h(7), fim: h(9) }, agora)).toBe("inicio-no-passado");
  });
});

describe("reservasConflitantes (RF-07)", () => {
  const ativa = { ...reserva(h(10)), id: "a" };
  const cancelada = { ...reserva(h(10), StatusReserva.CANCELADA), id: "c" };

  it("só considera reservas ativas", () => {
    expect(reservasConflitantes({ inicio: h(10), fim: h(11) }, [ativa, cancelada])).toEqual([ativa]);
  });

  it("ignora a própria reserva ao alterar", () => {
    expect(reservasConflitantes({ inicio: h(10), fim: h(11) }, [ativa], "a")).toEqual([]);
  });
});

describe("situacaoNoMomento", () => {
  const r = reserva(h(10)); // 10h às 11h

  it("distingue futura, em andamento e encerrada", () => {
    expect(situacaoNoMomento(r, h(9))).toBe("futura");
    expect(situacaoNoMomento(r, h(10))).toBe("em-andamento");
    expect(situacaoNoMomento(r, h(11))).toBe("encerrada");
  });
});
