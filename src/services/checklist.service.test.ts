import { describe, expect, it } from "vitest";

import { ChecklistInvalidoError, ChecklistService } from "./checklist.service";
import { CHECKLIST_PADRAO, MAXIMO_CARACTERES_ITEM, MAXIMO_ITENS_CHECKLIST } from "@/models/checklist";
import type { ConfiguracaoRepository } from "@/repositories/configuracao.repository";

function montar(gravado: string[] | null) {
  const salvos: string[][] = [];
  const repo: ConfiguracaoRepository = {
    escutarChecklist: (aoReceber) => {
      aoReceber(gravado);
      return () => {};
    },
    obterChecklist: async () => gravado,
    salvarChecklist: async (itens) => {
      salvos.push(itens);
    },
  };
  return { servico: new ChecklistService(repo), salvos };
}

describe("ChecklistService.obter", () => {
  it("usa a lista provisória enquanto o Coordenador não salvou nenhuma", async () => {
    for (const gravado of [null, []]) {
      const { servico } = montar(gravado);
      expect(await servico.obter()).toEqual({ itens: [...CHECKLIST_PADRAO], provisorio: true });
    }
  });

  it("usa a lista do laboratório quando existe", async () => {
    const { servico } = montar(["Capela desligada"]);
    expect(await servico.obter()).toEqual({ itens: ["Capela desligada"], provisorio: false });
  });

  it("a escuta aplica o mesmo critério", () => {
    const { servico } = montar(null);
    let recebido: unknown;
    servico.escutar(
      (v) => (recebido = v),
      () => {},
    );
    expect(recebido).toEqual({ itens: [...CHECKLIST_PADRAO], provisorio: true });
  });
});

describe("ChecklistService.salvar", () => {
  it("salva a lista normalizada", async () => {
    const { servico, salvos } = montar(null);
    expect(await servico.salvar([" Bancada ", "bancada", "Vidraria"], "coord")).toEqual([
      "Bancada",
      "Vidraria",
    ]);
    expect(salvos).toEqual([["Bancada", "Vidraria"]]);
  });

  it.each([
    ["vazio", ["   ", ""]],
    ["itens-demais", Array.from({ length: MAXIMO_ITENS_CHECKLIST + 1 }, (_, i) => `Item ${i}`)],
    ["item-longo", ["x".repeat(MAXIMO_CARACTERES_ITEM + 1)]],
  ] as const)("recusa lista com problema (%s) sem gravar", async (motivo, itens) => {
    const { servico, salvos } = montar(null);
    await expect(servico.salvar(itens, "coord")).rejects.toMatchObject({
      name: ChecklistInvalidoError.name,
      motivo,
    });
    expect(salvos).toHaveLength(0);
  });
});
