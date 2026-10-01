import { describe, expect, it } from "vitest";

import { EquipamentoService } from "./equipamento.service";
import { StatusEquipamento, type Equipamento } from "@/models/equipamento";
import type { EquipamentoRepository } from "@/repositories/equipamento.repository";

/**
 * Repositório em memória: o service é testado sem Firestore, graças à
 * injeção pelo construtor (RNF-08).
 */
function repositorioFalso(): EquipamentoRepository & { salvos: Equipamento[] } {
  const salvos: Equipamento[] = [];
  const naoUsado = () => {
    throw new Error("não usado neste teste");
  };
  return {
    salvos,
    async salvarEquipamento(e) {
      const salvo = { ...e, id: `id-${salvos.length + 1}` };
      salvos.push(salvo);
      return salvo;
    },
    obterEquipamento: naoUsado,
    obterTodosEquipamentos: async () => salvos,
    atualizarEquipamento: naoUsado,
    excluirEquipamento: naoUsado,
    obterEquipamentosDisponiveis: naoUsado,
    buscarEquipamentosPorNome: naoUsado,
    escutarTodosEquipamentos: (aoReceber) => {
      aoReceber(salvos);
      return () => {};
    },
    atualizarStatusEquipamento: naoUsado,
    bloquearParaManutencao: naoUsado,
  };
}

describe("EquipamentoService.cadastrar (RF-10)", () => {
  it("cadastra como disponível e fora de manutenção", async () => {
    const repo = repositorioFalso();
    const salvo = await new EquipamentoService(repo).cadastrar({
      nome: "Autoclave",
      descricao: "Vertical, 75 L",
    });
    expect(salvo.status).toBe(StatusEquipamento.DISPONIVEL);
    expect(salvo.emManutencao).toBe(false);
    expect(repo.salvos).toHaveLength(1);
  });

  it("recusa nome em branco sem tocar no banco", () => {
    const repo = repositorioFalso();
    expect(() => new EquipamentoService(repo).cadastrar({ nome: "   ", descricao: "" })).toThrow();
    expect(repo.salvos).toHaveLength(0);
  });
});
