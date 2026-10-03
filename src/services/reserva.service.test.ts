import { describe, expect, it } from "vitest";

import {
  ConflitoReservaError,
  EquipamentoEmManutencaoError,
  ForaDoPrazoError,
  PeriodoReservaInvalidoError,
  ReservaDeOutroUsuarioError,
  ReservaService,
} from "./reserva.service";
import { StatusEquipamento, type Equipamento } from "@/models/equipamento";
import { StatusLogReserva, type LogReserva } from "@/models/log-reserva";
import { StatusReserva, type Periodo, type Reserva } from "@/models/reserva";
import { NivelAcesso, type Usuario } from "@/models/usuario";
import type { NovaReservaDados, ReservaRepository } from "@/repositories/reserva.repository";

const agora = new Date("2026-10-10T12:00:00Z");
const h = (horas: number) => new Date(agora.getTime() + horas * 60 * 60 * 1000);
const ana: Usuario = { id: "u1", nome: "Ana", email: "ana@ufv.br", nivelAcesso: NivelAcesso.ALUNO };
const autoclave: Equipamento = {
  id: "e1",
  nome: "Autoclave",
  descricao: "",
  status: StatusEquipamento.DISPONIVEL,
  emManutencao: false,
};

function reserva(id: string, inicio: number, fim: number, campos: Partial<Reserva> = {}): Reserva {
  return {
    id,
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

function montar(ativas: Reserva[] = [], { logFalha = false } = {}) {
  const criadas: NovaReservaDados[] = [];
  const alteradas: { id: string; periodo: Periodo }[] = [];
  const canceladas: string[] = [];
  const logs: LogReserva[] = [];
  const repo: ReservaRepository = {
    escutarAtivasAPartirDe: () => () => {},
    escutarDoUsuarioAPartirDe: () => () => {},
    buscarAtivasDoEquipamento: async () => ativas,
    buscarAtivasDoUsuario: async () => ativas,
    async criar(dados) {
      criadas.push(dados);
      return reserva("nova", 0, 1, { horaInicio: dados.periodo.inicio, horaFim: dados.periodo.fim });
    },
    async alterarPeriodo(id, periodo) {
      alteradas.push({ id, periodo });
    },
    async cancelar(id) {
      canceladas.push(id);
    },
  };
  const logRepo = {
    async registrar(log: LogReserva) {
      if (logFalha) throw new Error("offline");
      logs.push(log);
    },
  };
  return { servico: new ReservaService(repo, logRepo), criadas, alteradas, canceladas, logs };
}

describe("ReservaService.reservar (RF-07)", () => {
  it("cria a reserva com quem reservou e o período, e registra o log", async () => {
    const { servico, criadas, logs } = montar();
    await servico.reservar(ana, autoclave, { inicio: h(3), fim: h(5) }, agora);
    expect(criadas).toEqual([
      {
        equipamentoId: "e1",
        equipamentoNome: "Autoclave",
        usuarioId: "u1",
        usuarioNome: "Ana",
        periodo: { inicio: h(3), fim: h(5) },
      },
    ]);
    expect(logs[0]).toMatchObject({ status: StatusLogReserva.ATIVA, usuarioEmail: "ana@ufv.br" });
  });

  it("aceita reserva de vários dias", async () => {
    const { servico, criadas } = montar();
    await servico.reservar(ana, autoclave, { inicio: h(3), fim: h(50) }, agora);
    expect(criadas).toHaveLength(1);
  });

  it.each([
    ["fim-antes-do-inicio", { inicio: h(5), fim: h(3) }],
    ["fim-antes-do-inicio", { inicio: h(5), fim: h(5) }],
    ["inicio-no-passado", { inicio: h(-1), fim: h(2) }],
  ] as const)("recusa período inválido (%s)", async (motivo, periodo) => {
    const { servico, criadas } = montar();
    await expect(servico.reservar(ana, autoclave, periodo, agora)).rejects.toMatchObject({
      name: PeriodoReservaInvalidoError.name,
      motivo,
    });
    expect(criadas).toHaveLength(0);
  });

  it("recusa equipamento em manutenção", async () => {
    const { servico } = montar();
    await expect(
      servico.reservar(ana, { ...autoclave, emManutencao: true }, { inicio: h(3), fim: h(5) }, agora),
    ).rejects.toBeInstanceOf(EquipamentoEmManutencaoError);
  });

  it("recusa conflito, informando a reserva que conflita (fluxo 5a)", async () => {
    const existente = reserva("r1", 4, 6, { usuarioNome: "Bruno" });
    const { servico, criadas } = montar([existente]);
    const erro = await servico
      .reservar(ana, autoclave, { inicio: h(3), fim: h(5) }, agora)
      .catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ConflitoReservaError);
    expect((erro as ConflitoReservaError).conflitos).toEqual([existente]);
    expect(criadas).toHaveLength(0);
  });

  it("aceita período que encosta em outra reserva", async () => {
    const { servico, criadas } = montar([reserva("r1", 5, 7)]);
    await servico.reservar(ana, autoclave, { inicio: h(3), fim: h(5) }, agora);
    expect(criadas).toHaveLength(1);
  });

  it("mantém a reserva quando só o log falha", async () => {
    const { servico, criadas } = montar([], { logFalha: true });
    await servico.reservar(ana, autoclave, { inicio: h(3), fim: h(5) }, agora);
    expect(criadas).toHaveLength(1);
  });
});

describe("ReservaService.alterar e cancelar (RF-08)", () => {
  it("altera com mais de 2 h de antecedência, ignorando a própria reserva no conflito", async () => {
    const propria = reserva("r1", 3, 5);
    const { servico, alteradas, logs } = montar([propria]);
    await servico.alterar(ana, propria, { inicio: h(4), fim: h(6) }, agora);
    expect(alteradas).toEqual([{ id: "r1", periodo: { inicio: h(4), fim: h(6) } }]);
    expect(logs[0]?.observacao).toBe("Horário alterado");
  });

  it("recusa alteração que conflita com outra reserva", async () => {
    const propria = reserva("r1", 3, 5);
    const outra = reserva("r2", 6, 8, { usuarioId: "u2" });
    const { servico, alteradas } = montar([propria, outra]);
    await expect(
      servico.alterar(ana, propria, { inicio: h(4), fim: h(7) }, agora),
    ).rejects.toBeInstanceOf(ConflitoReservaError);
    expect(alteradas).toHaveLength(0);
  });

  it("recusa alterar ou cancelar com 2 h ou menos para o início", async () => {
    const proxima = reserva("r1", 2, 4);
    const { servico, alteradas, canceladas } = montar([proxima]);
    await expect(
      servico.alterar(ana, proxima, { inicio: h(5), fim: h(6) }, agora),
    ).rejects.toBeInstanceOf(ForaDoPrazoError);
    await expect(servico.cancelar(ana, proxima, agora)).rejects.toBeInstanceOf(ForaDoPrazoError);
    expect(alteradas).toHaveLength(0);
    expect(canceladas).toHaveLength(0);
  });

  it("recusa reserva de outra pessoa", async () => {
    const alheia = reserva("r1", 5, 6, { usuarioId: "u2" });
    const { servico } = montar([alheia]);
    await expect(servico.cancelar(ana, alheia, agora)).rejects.toBeInstanceOf(
      ReservaDeOutroUsuarioError,
    );
  });

  it("cancela e registra o cancelamento no log", async () => {
    const futura = reserva("r1", 5, 6);
    const { servico, canceladas, logs } = montar([futura]);
    await servico.cancelar(ana, futura, agora);
    expect(canceladas).toEqual(["r1"]);
    expect(logs[0]).toMatchObject({
      status: StatusLogReserva.CANCELADA,
      motivoCancelamento: "Cancelada pelo usuário",
      dataHoraCancelamento: agora,
    });
  });
});
