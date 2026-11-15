import { describe, expect, it } from "vitest";

import {
  EquipamentoComReservasError,
  EquipamentoInvalidoError,
  EquipamentoService,
} from "./equipamento.service";
import { StatusEquipamento, type DadosEquipamento, type Equipamento } from "@/models/equipamento";
import { StatusReserva, type Reserva } from "@/models/reserva";
import type { EquipamentoRepository } from "@/repositories/equipamento.repository";

const agora = new Date("2026-10-10T12:00:00Z");

function reserva(id: string, fimEmHoras: number): Reserva {
  const fim = new Date(agora.getTime() + fimEmHoras * 60 * 60 * 1000);
  return {
    id,
    equipamentoId: "e1",
    equipamentoNome: "Autoclave",
    usuarioId: "u1",
    usuarioNome: "Ana",
    dataReserva: fim,
    dataFim: fim,
    horaInicio: new Date(fim.getTime() - 60 * 60 * 1000),
    horaFim: fim,
    status: StatusReserva.ATIVA,
  };
}

/**
 * Repositórios em memória: o service é testado sem Firestore, graças à
 * injeção pelo construtor (RNF-07).
 */
function montar(ativas: Reserva[] = []) {
  const criados: DadosEquipamento[] = [];
  const editados: { id: string; dados: DadosEquipamento }[] = [];
  const excluidos: string[] = [];
  const cancelados: string[] = [];
  const naoUsado = () => {
    throw new Error("não usado neste teste");
  };
  const repo: EquipamentoRepository = {
    async criarEquipamento(dados) {
      criados.push(dados);
      return {
        ...dados,
        id: `id-${criados.length}`,
        status: StatusEquipamento.DISPONIVEL,
        emManutencao: false,
      } satisfies Equipamento;
    },
    obterEquipamento: naoUsado,
    async atualizarDados(id, dados) {
      editados.push({ id, dados });
    },
    async excluirEquipamento(id) {
      excluidos.push(id);
    },
    bloquearParaManutencao: naoUsado,
    escutarTodosEquipamentos: naoUsado,
    escutarEquipamento: naoUsado,
  };
  const reservas = {
    buscarAtivasDoEquipamento: async () => ativas,
    cancelar: async (id: string) => {
      cancelados.push(id);
    },
  };
  return {
    servico: new EquipamentoService(repo, reservas),
    criados,
    editados,
    excluidos,
    cancelados,
  };
}

describe("EquipamentoService.cadastrar e editar (RF-10)", () => {
  it("cadastra com os dados limpos", async () => {
    const { servico, criados } = montar();
    await servico.cadastrar({
      nome: "  Autoclave ",
      descricao: " Vertical, 75 L ",
      linkPop: " https://drive.google.com/x ",
    });
    expect(criados).toEqual([
      { nome: "Autoclave", descricao: "Vertical, 75 L", linkPop: "https://drive.google.com/x" },
    ]);
  });

  it("recusa nome em branco sem tocar no banco (fluxo 3a)", async () => {
    const { servico, criados } = montar();
    await expect(servico.cadastrar({ nome: "   ", descricao: "" })).rejects.toMatchObject({
      name: EquipamentoInvalidoError.name,
      motivo: "nome-vazio",
    });
    expect(criados).toHaveLength(0);
  });

  it.each(["javascript:alert(1)", "drive.google.com/sem-protocolo", "data:text/html,x"])(
    "recusa POP que não é link http(s): %s",
    async (linkPop) => {
      const { servico, editados } = montar();
      await expect(
        servico.editar("e1", { nome: "Autoclave", descricao: "", linkPop }),
      ).rejects.toMatchObject({
        motivo: "pop-invalido",
      });
      expect(editados).toHaveLength(0);
    },
  );

  it("POP vazio remove o link", async () => {
    const { servico, editados } = montar();
    await servico.editar("e1", { nome: "Autoclave", descricao: "", linkPop: "  " });
    expect(editados[0]?.dados).toEqual({ nome: "Autoclave", descricao: "" });
  });
});

describe("EquipamentoService.excluir (fluxo 2a)", () => {
  it("exclui direto quando não há reservas pendentes", async () => {
    const { servico, excluidos } = montar([reserva("passada", -1)]);
    await servico.excluir("e1", false, agora);
    expect(excluidos).toEqual(["e1"]);
  });

  it("pede confirmação quando há reservas pendentes", async () => {
    const { servico, excluidos } = montar([reserva("r1", 2), reserva("r2", 30)]);
    const erro = await servico.excluir("e1", false, agora).catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(EquipamentoComReservasError);
    expect((erro as EquipamentoComReservasError).quantidade).toBe(2);
    expect(excluidos).toHaveLength(0);
  });

  it("confirmado, cancela as reservas pendentes e exclui", async () => {
    const { servico, excluidos, cancelados } = montar([reserva("r1", 2), reserva("passada", -1)]);
    await servico.excluir("e1", true, agora);
    expect(cancelados).toEqual(["r1"]);
    expect(excluidos).toEqual(["e1"]);
  });
});

describe("EquipamentoService.importar (Gestão)", () => {
  it("cria e atualiza, e lista as linhas recusadas sem parar as outras", async () => {
    const { servico, criados, editados } = montar();
    const resultado = await servico.importar([
      { linha: 2, nome: "Estufa", situacao: "novo", dados: { nome: "Estufa", descricao: "" } },
      {
        linha: 3,
        nome: "Autoclave",
        situacao: "atualizar",
        alvoId: "e1",
        mudancas: ["descricao"],
        dados: { nome: "Autoclave", descricao: "75 L" },
      },
      { linha: 4, nome: " ", situacao: "novo", dados: { nome: " ", descricao: "" } },
      {
        linha: 5,
        nome: "Banho",
        situacao: "novo",
        dados: { nome: "Banho", descricao: "", linkPop: "javascript:alert(1)" },
      },
      {
        linha: 6,
        nome: "Igual",
        situacao: "igual",
        alvoId: "e2",
        dados: { nome: "Igual", descricao: "" },
      },
    ]);
    expect(resultado).toEqual({
      gravados: 2,
      falhas: [
        { linha: 4, nome: " " },
        { linha: 5, nome: "Banho" },
      ],
    });
    expect(criados.map((c) => c.nome)).toEqual(["Estufa"]);
    expect(editados).toEqual([{ id: "e1", dados: { nome: "Autoclave", descricao: "75 L" } }]);
  });
});
