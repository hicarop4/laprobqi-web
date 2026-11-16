import { describe, expect, it } from "vitest";

import {
  ConflitoReservaError,
  EquipamentoEmManutencaoError,
  ForaDoPrazoError,
  PeriodoReservaInvalidoError,
  ReservaDeOutroUsuarioError,
  ReservaIniciadaError,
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
  const substituidas: { antiga: string; nova: NovaReservaDados }[] = [];
  const logs: LogReserva[] = [];
  const repo: ReservaRepository = {
    escutarAtivasAPartirDe: () => () => {},
    escutarDoUsuarioAPartirDe: () => () => {},
    buscarAtivasDoEquipamento: async () => ativas,
    buscarAtivasDoUsuario: async () => ativas,
    async criar(dados) {
      criadas.push(dados);
      return reserva("nova", 0, 1, {
        horaInicio: dados.periodo.inicio,
        horaFim: dados.periodo.fim,
      });
    },
    async alterarPeriodo(id, periodo) {
      alteradas.push({ id, periodo });
    },
    async substituir(antiga, nova) {
      substituidas.push({ antiga: antiga.id!, nova });
      return reserva("nova", 0, 1, { horaInicio: nova.periodo.inicio, horaFim: nova.periodo.fim });
    },
    async cancelar(id) {
      canceladas.push(id);
    },
    async cancelarReserva(r) {
      canceladas.push(r.id!);
    },
  };
  const logRepo = {
    async registrar(log: LogReserva) {
      if (logFalha) throw new Error("offline");
      logs.push(log);
    },
  };
  return { servico: new ReservaService(repo, logRepo), criadas, alteradas, canceladas, substituidas, logs };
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
      servico.reservar(
        ana,
        { ...autoclave, emManutencao: true },
        { inicio: h(3), fim: h(5) },
        agora,
      ),
    ).rejects.toBeInstanceOf(EquipamentoEmManutencaoError);
  });

  it("recusa conflito, informando a reserva que conflita (fluxo 5a)", async () => {
    const existente = reserva("r1", 4, 6, { usuarioNome: "Bruno" });
    const { servico, criadas } = montar([existente]);
    const erro = await servico
      .reservar(ana, autoclave, { inicio: h(3), fim: h(5) }, agora)
      .catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ConflitoReservaError);
    // Os conflitos vêm agrupados (com `segmentos`); a reserva é a mesma.
    expect((erro as ConflitoReservaError).conflitos).toEqual([
      { ...existente, segmentos: [existente] },
    ]);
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

  it("ao virar reserva de vários dias, grava o nome atual do perfil do dono", async () => {
    // O Coordenador corrigiu o nome depois da reserva: as regras exigem o
    // nome do perfil, então o nome antigo faria a gravação ser recusada.
    const propria = reserva("r1", 3, 5, { usuarioNome: "Ana (nome antigo)" });
    const { servico, substituidas } = montar([propria]);
    await servico.alterar(ana, propria, { inicio: h(4), fim: h(50) }, agora);
    expect(substituidas[0]?.nova.usuarioNome).toBe("Ana");
  });

  it("o Coordenador, ao alterar a reserva de um membro, mantém o nome do membro", async () => {
    const coordenadora: Usuario = { ...ana, id: "c1", nome: "Coordenadora", nivelAcesso: NivelAcesso.COORDENADOR };
    const daAna = reserva("r1", 3, 5);
    const { servico, substituidas } = montar([daAna]);
    await servico.alterar(coordenadora, daAna, { inicio: h(4), fim: h(50) }, agora);
    expect(substituidas[0]?.nova).toMatchObject({ usuarioId: "u1", usuarioNome: "Ana" });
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

describe("ReservaService — Coordenador gerencia as reservas de todos", () => {
  const coordenadora: Usuario = {
    id: "c1",
    nome: "Coordenadora",
    email: "coord@ufv.br",
    nivelAcesso: NivelAcesso.COORDENADOR,
  };

  it("reserva em nome de um membro", async () => {
    const { servico, criadas, logs } = montar();
    await servico.reservar(coordenadora, autoclave, { inicio: h(3), fim: h(5) }, agora, ana);
    expect(criadas[0]).toMatchObject({ usuarioId: "u1", usuarioNome: "Ana" });
    expect(logs[0]).toMatchObject({ usuarioId: "c1", observacao: expect.stringContaining("Ana") });
  });

  it("não deixa um Aluno reservar em nome de outra pessoa", async () => {
    const { servico, criadas } = montar();
    const bruno = { id: "u2", nome: "Bruno" };
    await expect(
      servico.reservar(ana, autoclave, { inicio: h(3), fim: h(5) }, agora, bruno),
    ).rejects.toBeInstanceOf(ReservaDeOutroUsuarioError);
    expect(criadas).toHaveLength(0);
  });

  it("altera e cancela reserva de outra pessoa, mesmo perto do início", async () => {
    const perto = reserva("r1", 1, 2);
    const { servico, alteradas, canceladas, logs } = montar([perto]);
    await servico.alterar(coordenadora, perto, { inicio: h(4), fim: h(5) }, agora);
    await servico.cancelar(coordenadora, perto, agora);
    expect(alteradas).toHaveLength(1);
    expect(canceladas).toEqual(["r1"]);
    expect(logs.at(-1)).toMatchObject({ motivoCancelamento: "Cancelada pelo Coordenador" });
  });

  it.each([
    ["em andamento", reserva("r2", -1, 1)],
    ["já encerrada, ainda não fechada", reserva("r3", -3, -1)],
    ["começando agora", reserva("r4", 0, 1)],
  ])("não altera nem cancela reserva %s", async (_caso, iniciada) => {
    const { servico, alteradas, canceladas } = montar([iniciada]);
    await expect(
      servico.alterar(coordenadora, iniciada, { inicio: h(4), fim: h(5) }, agora),
    ).rejects.toBeInstanceOf(ReservaIniciadaError);
    await expect(servico.cancelar(coordenadora, iniciada, agora)).rejects.toBeInstanceOf(
      ReservaIniciadaError,
    );
    expect(alteradas).toHaveLength(0);
    expect(canceladas).toHaveLength(0);
  });
});

describe("ReservaService — reservas de vários dias", () => {
  /** Reserva agrupada de dois dias (h(30)→h(40)), com os segmentos `g1` e `g1b`. */
  function deDoisDias(): Reserva {
    const grupo = { grupoId: "g1", grupoInicio: h(30), grupoFim: h(40) };
    const segmentos = [reserva("g1", 30, 36, grupo), reserva("g1b", 36, 40, grupo)];
    return { ...reserva("g1", 30, 40, grupo), segmentos };
  }

  it("mostra o conflito com uma reserva de vários dias inteira, não só o dia que bateu", async () => {
    const grupo = { grupoId: "g1", grupoInicio: h(30), grupoFim: h(40) };
    const { servico } = montar([reserva("g1", 30, 36, grupo), reserva("g1b", 36, 40, grupo)]);
    const erro = await servico
      .reservar(ana, autoclave, { inicio: h(37), fim: h(38) }, agora)
      .catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ConflitoReservaError);
    expect((erro as ConflitoReservaError).conflitos).toEqual([
      expect.objectContaining({ id: "g1", horaInicio: h(30), horaFim: h(40) }),
    ]);
  });

  it("altera uma reserva de vários dias substituindo-a, sem conflitar consigo mesma", async () => {
    const atual = deDoisDias();
    const { servico, alteradas, substituidas } = montar(atual.segmentos);
    await servico.alterar(ana, atual, { inicio: h(32), fim: h(42) }, agora);
    expect(alteradas).toEqual([]);
    expect(substituidas).toEqual([
      {
        antiga: "g1",
        nova: {
          equipamentoId: "e1",
          equipamentoNome: "Autoclave",
          usuarioId: "u1",
          usuarioNome: "Ana",
          periodo: { inicio: h(32), fim: h(42) },
        },
      },
    ]);
  });

  it("substitui também a reserva de um dia que passa a atravessar a meia-noite", async () => {
    // agora = 10/10 09:00 em Brasília; h(14) = 23:00 do mesmo dia.
    const propria = reserva("r1", 13, 14);
    const { servico, alteradas, substituidas } = montar([propria]);
    await servico.alterar(ana, propria, { inicio: h(13), fim: h(16) }, agora);
    expect(alteradas).toEqual([]);
    expect(substituidas.map((s) => s.antiga)).toEqual(["r1"]);
  });

  it("cancela a reserva inteira de uma vez", async () => {
    const { servico, canceladas } = montar();
    await servico.cancelar(ana, deDoisDias(), agora);
    expect(canceladas).toEqual(["g1"]);
  });
});
