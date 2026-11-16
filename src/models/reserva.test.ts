import { describe, expect, it } from "vitest";

import {
  ANTECEDENCIA_MINIMA_MS,
  MAXIMO_DIAS_RESERVA,
  StatusReserva,
  agruparReservas,
  dividirPorDia,
  haConflito,
  paraData,
  podeAlterar,
  proximaMudanca,
  reservasConflitantes,
  segmentosDe,
  situacaoNoMomento,
  validarPeriodo,
  type Reserva,
} from "./reserva";
import { instanteNoLaboratorio } from "./fuso-laboratorio";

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

  it("recusa data inválida em vez de aceitar um período sem nenhum dia", () => {
    const invalida = new Date(Number.NaN);
    expect(validarPeriodo({ inicio: invalida, fim: h(10) }, agora)).toBe("fim-antes-do-inicio");
    expect(validarPeriodo({ inicio: h(9), fim: invalida }, agora)).toBe("fim-antes-do-inicio");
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

// ---------------------------------------------------------------------------
// Reservas de vários dias: um documento por dia do laboratório
// ---------------------------------------------------------------------------

/** Instante no horário do laboratório: `lab("2026-10-10", "08:00")`. */
const lab = (data: string, hora = "00:00") => instanteNoLaboratorio(data, hora)!;

describe("dividirPorDia", () => {
  it("mantém inteiro um período dentro do mesmo dia", () => {
    const periodo = { inicio: lab("2026-10-10", "08:00"), fim: lab("2026-10-10", "12:00") };
    expect(dividirPorDia(periodo)).toEqual([periodo]);
  });

  it("corta na meia-noite de Brasília, qualquer que seja o fuso do computador", () => {
    const partes = dividirPorDia({ inicio: lab("2026-10-10", "22:00"), fim: lab("2026-10-12", "10:00") });
    expect(partes).toEqual([
      { inicio: lab("2026-10-10", "22:00"), fim: lab("2026-10-11") },
      { inicio: lab("2026-10-11"), fim: lab("2026-10-12") },
      { inicio: lab("2026-10-12"), fim: lab("2026-10-12", "10:00") },
    ]);
  });

  it("não cria um dia vazio quando o fim é exatamente meia-noite", () => {
    expect(dividirPorDia({ inicio: lab("2026-10-10", "22:00"), fim: lab("2026-10-11") })).toHaveLength(1);
  });
});

describe("validarPeriodo — duração máxima", () => {
  const agora = lab("2026-10-01");
  it(`aceita até ${MAXIMO_DIAS_RESERVA} dias e recusa mais`, () => {
    const inicio = lab("2026-10-10");
    const dias = (n: number) => new Date(inicio.getTime() + n * 24 * 60 * 60 * 1000);
    expect(validarPeriodo({ inicio, fim: dias(MAXIMO_DIAS_RESERVA) }, agora)).toBeNull();
    expect(validarPeriodo({ inicio, fim: dias(MAXIMO_DIAS_RESERVA + 1) }, agora)).toBe("longo-demais");
  });
});

describe("agruparReservas", () => {
  const inicio = lab("2026-10-10", "22:00");
  const fim = lab("2026-10-12", "10:00");
  const segmento = (id: string, de: Date, ate: Date, status = StatusReserva.ATIVA): Reserva => ({
    ...reserva(de, status),
    id,
    horaInicio: de,
    horaFim: ate,
    grupoId: "g1",
    grupoInicio: inicio,
    grupoFim: fim,
  });
  const dias = [
    segmento("g1", inicio, lab("2026-10-11")),
    segmento("s2", lab("2026-10-11"), lab("2026-10-12")),
    segmento("s3", lab("2026-10-12"), fim),
  ];

  it("junta os dias numa reserva só, com o id e o período do grupo", () => {
    const [agrupada, ...resto] = agruparReservas([dias[2]!, dias[0]!, dias[1]!]);
    expect(resto).toEqual([]);
    expect(agrupada).toMatchObject({ id: "g1", horaInicio: inicio, horaFim: fim, status: StatusReserva.ATIVA });
    expect(agrupada!.segmentos!.map((s) => s.id)).toEqual(["g1", "s2", "s3"]);
  });

  it("mostra o período inteiro mesmo quando só chegaram os dias que faltam", () => {
    const [agrupada] = agruparReservas([dias[2]!]);
    expect(agrupada).toMatchObject({ id: "g1", horaInicio: inicio, horaFim: fim });
  });

  it("continua ativa enquanto algum dia estiver ativo", () => {
    const [emCurso] = agruparReservas([
      { ...dias[0]!, status: StatusReserva.FINALIZADA },
      dias[1]!,
      dias[2]!,
    ]);
    expect(emCurso!.status).toBe(StatusReserva.ATIVA);
    const [encerrada] = agruparReservas([
      { ...dias[0]!, status: StatusReserva.FINALIZADA },
      { ...dias[1]!, status: StatusReserva.CANCELADA },
    ]);
    expect(encerrada!.status).toBe(StatusReserva.FINALIZADA);
  });

  it("passa reservas de um dia como estão, ordenando tudo pelo início", () => {
    const simples = { ...reserva(lab("2026-10-09", "08:00")), id: "r1" };
    const lista = agruparReservas([...dias, simples]);
    expect(lista.map((r) => r.id)).toEqual(["r1", "g1"]);
    expect(lista[0]!.segmentos).toEqual([simples]);
    expect(segmentosDe(simples)).toEqual([simples]);
  });

  it("ao alterar, ignora todos os dias da própria reserva no conflito", () => {
    const periodo = { inicio: lab("2026-10-11", "08:00"), fim: lab("2026-10-11", "09:00") };
    expect(reservasConflitantes(periodo, dias)).toHaveLength(1);
    expect(reservasConflitantes(periodo, dias, "g1")).toHaveLength(0);
  });
});

describe("proximaMudanca (RF-09)", () => {
  const agora = lab("2026-10-10", "10:00");
  const r = (de: string, ate: string, status = StatusReserva.ATIVA): Reserva => ({
    ...reserva(lab("2026-10-10", de), status),
    horaInicio: lab("2026-10-10", de),
    horaFim: lab("2026-10-10", ate),
  });

  it("é o próximo início ou fim de uma reserva ativa", () => {
    expect(proximaMudanca([r("09:00", "11:00"), r("10:30", "12:00")], agora)).toEqual(
      lab("2026-10-10", "10:30"),
    );
    expect(proximaMudanca([r("09:00", "11:00")], agora)).toEqual(lab("2026-10-10", "11:00"));
  });

  it("ignora reservas canceladas e instantes que já passaram", () => {
    expect(proximaMudanca([r("10:30", "12:00", StatusReserva.CANCELADA)], agora)).toBeUndefined();
    expect(proximaMudanca([r("08:00", "09:00")], agora)).toBeUndefined();
  });
});
