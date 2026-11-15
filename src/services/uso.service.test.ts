import { describe, expect, it } from "vitest";

import { UsoNaoIniciadoError, UsoService } from "./uso.service";
import { StatusEquipamento, type Equipamento } from "@/models/equipamento";
import { StatusLogReserva, type LogReserva } from "@/models/log-reserva";
import { StatusRegistroUso, type RegistroUso } from "@/models/registro-uso";
import { StatusReserva, type Reserva } from "@/models/reserva";
import { NivelAcesso, type Usuario } from "@/models/usuario";
import type { UsoEquipamentoRepository } from "@/repositories/uso-equipamento.repository";

const agora = new Date("2026-10-10T12:00:00Z");
const h = (horas: number) => new Date(agora.getTime() + horas * 60 * 60 * 1000);
const ana: Usuario = { id: "u1", nome: "Ana", email: "ana@ufv.br", nivelAcesso: NivelAcesso.ALUNO };

function reserva(id: string, inicio: number, fim: number): Reserva {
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
  };
}

function registroAberto(reservaId: string): RegistroUso {
  return {
    id: `uso-${reservaId}`,
    equipamentoId: "e1",
    equipamentoNome: "Autoclave",
    usuarioId: "u1",
    usuarioNome: "Ana",
    reservaId,
    inicio: h(-1),
    status: StatusRegistroUso.EM_ANDAMENTO,
    observacoes: "",
  };
}

function montar({
  ativas = [] as Reserva[],
  abertos = {} as Record<string, RegistroUso>,
  usoAtual = null as string | null,
  emManutencao = false,
  falharEm = "" as string,
} = {}) {
  const chamadas: string[] = [];
  const logs: LogReserva[] = [];
  const usos: UsoEquipamentoRepository = {
    buscarUsoAberto: async (_, reservaId) => abertos[reservaId] ?? null,
    obterUsoAtualDoEquipamento: async () => usoAtual,
    async iniciarUso(r, inicio, marcar) {
      if (r.id === falharEm) throw new Error("permission-denied");
      chamadas.push(`iniciar:${r.id}:${inicio.toISOString()}:${marcar}`);
      return registroAberto(r.id!);
    },
    async encerrarUso(registro, fim, liberar) {
      chamadas.push(`encerrar:${registro.reservaId}:${fim.toISOString()}:${liberar}`);
    },
    async registrarUsoConcluido(r, fim) {
      chamadas.push(`concluido:${r.id}:${fim.toISOString()}`);
    },
  };
  const equipamento: Equipamento = {
    id: "e1",
    nome: "Autoclave",
    descricao: "",
    status: StatusEquipamento.DISPONIVEL,
    emManutencao,
  };
  const servico = new UsoService(
    {
      buscarAtivasDoUsuario: async () => ativas,
      async cancelar(id) {
        chamadas.push(`cancelar:${id}`);
      },
    },
    usos,
    { obterEquipamento: async () => equipamento },
    { registrar: async (log) => void logs.push(log) },
  );
  return { servico, chamadas, logs };
}

describe("UsoService.reconciliar (RF-09)", () => {
  it("abre o uso da reserva em andamento, a partir do início da reserva", async () => {
    const { servico, chamadas } = montar({ ativas: [reserva("r1", -1, 2)] });
    const resultado = await servico.reconciliar(ana, agora);
    expect(chamadas).toEqual([`iniciar:r1:${h(-1).toISOString()}:true`]);
    expect(resultado).toEqual({ iniciados: 1, encerrados: 0, falhas: 0 });
  });

  it("não abre um segundo uso para a mesma reserva", async () => {
    const { servico, chamadas } = montar({
      ativas: [reserva("r1", -1, 2)],
      abertos: { r1: registroAberto("r1") },
    });
    await servico.reconciliar(ana, agora);
    expect(chamadas).toEqual([]);
  });

  it("com o equipamento em manutenção, registra o uso sem mudar o status dele", async () => {
    const { servico, chamadas } = montar({ ativas: [reserva("r1", -1, 2)], emManutencao: true });
    await servico.reconciliar(ana, agora);
    expect(chamadas).toEqual([`iniciar:r1:${h(-1).toISOString()}:false`]);
  });

  it("encerra no horário de término o uso aberto de reserva que já terminou", async () => {
    const { servico, chamadas, logs } = montar({
      ativas: [reserva("r1", -3, -1)],
      abertos: { r1: registroAberto("r1") },
      usoAtual: "uso-r1",
    });
    await servico.reconciliar(ana, agora);
    expect(chamadas).toEqual([`encerrar:r1:${h(-1).toISOString()}:true`]);
    expect(logs[0]?.status).toBe(StatusLogReserva.CONCLUIDA);
  });

  it("não libera o equipamento se outro uso já o ocupou", async () => {
    const { servico, chamadas } = montar({
      ativas: [reserva("r1", -3, -1)],
      abertos: { r1: registroAberto("r1") },
      usoAtual: "uso-de-outra-pessoa",
    });
    await servico.reconciliar(ana, agora);
    expect(chamadas).toEqual([`encerrar:r1:${h(-1).toISOString()}:false`]);
  });

  it("grava já encerrado o uso de reserva que passou sem o sistema aberto", async () => {
    const { servico, chamadas } = montar({ ativas: [reserva("r1", -3, -1)] });
    await servico.reconciliar(ana, agora);
    expect(chamadas).toEqual([`concluido:r1:${h(-1).toISOString()}`]);
  });

  it("ignora reservas futuras e segue adiante quando uma falha", async () => {
    const { servico, chamadas } = montar({
      ativas: [reserva("futura", 2, 3), reserva("falha", -1, 1), reserva("r3", -2, 2)],
      falharEm: "falha",
    });
    const resultado = await servico.reconciliar(ana, agora);
    expect(chamadas).toEqual([`iniciar:r3:${h(-2).toISOString()}:true`]);
    expect(resultado).toEqual({ iniciados: 1, encerrados: 0, falhas: 1 });
  });
});

describe("UsoService.finalizar (RF-09, ação explícita)", () => {
  it("encerra agora e libera o equipamento", async () => {
    const { servico, chamadas } = montar({
      abertos: { r1: registroAberto("r1") },
      usoAtual: "uso-r1",
    });
    await servico.finalizar(ana, reserva("r1", -1, 2), agora);
    expect(chamadas).toEqual([`encerrar:r1:${agora.toISOString()}:true`]);
  });

  it("recusa reserva que ainda não começou ou já terminou", async () => {
    const { servico } = montar();
    await expect(servico.finalizar(ana, reserva("r1", 1, 2), agora)).rejects.toBeInstanceOf(
      UsoNaoIniciadoError,
    );
    await expect(servico.finalizar(ana, reserva("r2", -2, -1), agora)).rejects.toBeInstanceOf(
      UsoNaoIniciadoError,
    );
  });
});

describe("UsoService.finalizar — reserva de vários dias", () => {
  it("encerra o dia atual e cancela os dias seguintes", async () => {
    const grupo = { grupoId: "g1", grupoInicio: h(-2), grupoFim: h(30) };
    const segmentos = [
      { ...reserva("g1", -2, 6), ...grupo },
      { ...reserva("g1b", 6, 30), ...grupo },
    ];
    const agrupada = { ...reserva("g1", -2, 30), ...grupo, segmentos };
    const { servico, chamadas } = montar({ abertos: { g1: registroAberto("g1") }, usoAtual: "uso-g1" });
    await servico.finalizar(ana, agrupada, agora);
    expect(chamadas).toEqual([`encerrar:g1:${agora.toISOString()}:true`, "cancelar:g1b"]);
  });
});
