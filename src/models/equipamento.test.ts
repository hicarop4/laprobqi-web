import { describe, expect, it } from "vitest";

import {
  StatusEquipamento,
  disponivelNoPeriodo,
  filtrarPorNome,
  proximaReserva,
  statusExibido,
  type Equipamento,
} from "./equipamento";
import { StatusReserva, type Reserva } from "./reserva";

const lista: Equipamento[] = ["Autoclave", "Centrífuga", "Espectrofotômetro"].map((nome) => ({
  id: nome,
  nome,
  descricao: "",
  status: StatusEquipamento.DISPONIVEL,
  emManutencao: false,
}));

describe("filtrarPorNome (RF-06)", () => {
  it("devolve tudo com busca vazia", () => {
    expect(filtrarPorNome(lista, "  ")).toHaveLength(3);
  });

  it("ignora maiúsculas e acentos", () => {
    expect(filtrarPorNome(lista, "CENTRIFUGA").map((e) => e.nome)).toEqual(["Centrífuga"]);
    expect(filtrarPorNome(lista, "fotometro").map((e) => e.nome)).toEqual(["Espectrofotômetro"]);
  });

  it("encontra por trecho do nome", () => {
    expect(filtrarPorNome(lista, "clav").map((e) => e.nome)).toEqual(["Autoclave"]);
  });
});

// 12h de 10/10/2026 em Brasília.
const agora = new Date("2026-10-10T15:00:00Z");
const h = (horas: number) => new Date(agora.getTime() + horas * 60 * 60 * 1000);
const autoclave: Equipamento = {
  id: "e1",
  nome: "Autoclave",
  descricao: "",
  status: StatusEquipamento.DISPONIVEL,
  emManutencao: false,
};

function reserva(inicio: number, fim: number, campos: Partial<Reserva> = {}): Reserva {
  return {
    id: `r${inicio}`,
    equipamentoId: "e1",
    equipamentoNome: "Autoclave",
    usuarioId: "u1",
    usuarioNome: "Ana",
    dataReserva: h(inicio),
    dataFim: h(fim),
    horaInicio: h(inicio),
    horaFim: h(fim),
    status: StatusReserva.ATIVA,
    ...campos,
  };
}

describe("statusExibido (RF-06)", () => {
  it("manutenção vence qualquer reserva", () => {
    expect(statusExibido({ ...autoclave, emManutencao: true }, [reserva(-1, 1)], agora)).toBe(
      "MANUTENCAO",
    );
  });

  it("reserva em andamento significa em uso", () => {
    expect(statusExibido(autoclave, [reserva(-1, 1)], agora)).toBe("EM_USO");
  });

  it("reserva que ainda começa hoje significa reservado; amanhã, não", () => {
    expect(statusExibido(autoclave, [reserva(3, 4)], agora)).toBe("RESERVADO");
    expect(statusExibido(autoclave, [reserva(20, 21)], agora)).toBe("DISPONIVEL");
  });

  it("ignora reservas canceladas e de outros equipamentos", () => {
    const reservas = [
      reserva(-1, 1, { status: StatusReserva.CANCELADA }),
      reserva(-1, 1, { equipamentoId: "e2" }),
    ];
    expect(statusExibido(autoclave, reservas, agora)).toBe("DISPONIVEL");
  });

  it("respeita o em uso gravado pelo Android, mas não um uso da web já encerrado", () => {
    expect(statusExibido({ ...autoclave, status: StatusEquipamento.EM_USO }, [], agora)).toBe(
      "EM_USO",
    );
    expect(
      statusExibido({ ...autoclave, status: StatusEquipamento.EM_USO, usoAtualId: "u" }, [], agora),
    ).toBe("DISPONIVEL");
  });
});

describe("proximaReserva e disponivelNoPeriodo", () => {
  const reservas = [reserva(-3, -2), reserva(5, 6), reserva(2, 3)];

  it("a próxima é a primeira que ainda não terminou", () => {
    expect(proximaReserva(autoclave, reservas, agora)?.id).toBe("r2");
  });

  it("livre só fora das reservas e fora de manutenção (busca avançada)", () => {
    expect(disponivelNoPeriodo(autoclave, reservas, { inicio: h(3), fim: h(5) })).toBe(true);
    expect(disponivelNoPeriodo(autoclave, reservas, { inicio: h(2), fim: h(4) })).toBe(false);
    expect(
      disponivelNoPeriodo({ ...autoclave, emManutencao: true }, [], { inicio: h(3), fim: h(5) }),
    ).toBe(false);
  });
});
