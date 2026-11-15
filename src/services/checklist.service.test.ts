import { describe, expect, it } from "vitest";

import {
  ChecklistIncompletoError,
  ChecklistInvalidoError,
  ChecklistService,
  PeriodoInvalidoError,
} from "./checklist.service";
import { CHECKLIST_PADRAO, MAXIMO_CARACTERES_ITEM, MAXIMO_ITENS_CHECKLIST } from "@/models/checklist";
import { NivelAcesso, type Usuario } from "@/models/usuario";
import type { ConfiguracaoRepository } from "@/repositories/configuracao.repository";
import type {
  EnvioChecklistRepository,
  NovoEnvioChecklist,
} from "@/repositories/envio-checklist.repository";

const ana: Usuario = { id: "u1", nome: "Ana", email: "ana@ufv.br", nivelAcesso: NivelAcesso.ALUNO };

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
    escutarDocumentos: () => () => {},
    salvarDocumentos: async () => {},
    escutarModulosOcultos: () => () => {},
    salvarModulosOcultos: async () => {},
  };
  const registrados: NovoEnvioChecklist[] = [];
  const periodos: { de: Date; ate: Date }[] = [];
  const cortes: { usuarioId: string; desde: Date }[] = [];
  const envios: EnvioChecklistRepository = {
    registrar: async (envio) => {
      registrados.push(envio);
    },
    escutarDoUsuario: (usuarioId, desde) => {
      cortes.push({ usuarioId, desde });
      return () => {};
    },
    escutarPorPeriodo: (de, ate) => {
      periodos.push({ de, ate });
      return () => {};
    },
  };
  return { servico: new ChecklistService(repo, envios), salvos, registrados, periodos, cortes };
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

describe("ChecklistService.enviar", () => {
  it("registra quem enviou e a lista em vigor, toda marcada", async () => {
    const { servico, registrados } = montar(["Bancada", "Vidraria"]);
    await servico.enviar(ana, [
      { item: "Bancada", feito: true },
      { item: "Vidraria", feito: true },
    ]);
    expect(registrados).toEqual([
      {
        usuarioId: "u1",
        usuarioNome: "Ana",
        usuarioEmail: "ana@ufv.br",
        itens: [
          { item: "Bancada", feito: true },
          { item: "Vidraria", feito: true },
        ],
      },
    ]);
  });

  it("recusa item desmarcado sem gravar", async () => {
    const { servico, registrados } = montar(["Bancada", "Vidraria"]);
    await expect(
      servico.enviar(ana, [
        { item: "Bancada", feito: true },
        { item: "Vidraria", feito: false },
      ]),
    ).rejects.toBeInstanceOf(ChecklistIncompletoError);
    expect(registrados).toHaveLength(0);
  });

  it("recusa quando o Coordenador acrescentou um item que a pessoa não viu", async () => {
    const { servico, registrados } = montar(["Bancada", "Vidraria", "Capela desligada"]);
    await expect(
      servico.enviar(ana, [
        { item: "Bancada", feito: true },
        { item: "Vidraria", feito: true },
      ]),
    ).rejects.toBeInstanceOf(ChecklistIncompletoError);
    expect(registrados).toHaveLength(0);
  });

  it("ignora itens que não estão na lista em vigor", async () => {
    const { servico, registrados } = montar(["Bancada"]);
    await servico.enviar(ana, [
      { item: "Bancada", feito: true },
      { item: "Item inventado", feito: true },
    ]);
    expect(registrados[0]?.itens).toEqual([{ item: "Bancada", feito: true }]);
  });

  it("confere contra a lista provisória quando não há lista do laboratório", async () => {
    const { servico, registrados } = montar(null);
    await servico.enviar(
      ana,
      CHECKLIST_PADRAO.map((item) => ({ item, feito: true })),
    );
    expect(registrados).toHaveLength(1);
  });
});

describe("ChecklistService.escutarEnviosDoPeriodo", () => {
  it("consulta os dias inteiros no horário de Brasília", () => {
    const { servico, periodos } = montar(null);
    servico.escutarEnviosDoPeriodo("2026-10-01", "2026-10-07", () => {}, () => {});
    expect(periodos[0]?.de.toISOString()).toBe("2026-10-01T03:00:00.000Z");
    expect(periodos[0]?.ate.toISOString()).toBe("2026-10-08T03:00:00.000Z");
  });

  it("recusa período inválido sem consultar o banco", () => {
    const { servico, periodos } = montar(null);
    expect(() =>
      servico.escutarEnviosDoPeriodo("2026-10-07", "2026-10-01", () => {}, () => {}),
    ).toThrow(PeriodoInvalidoError);
    expect(periodos).toHaveLength(0);
  });
});

describe("ChecklistService.escutarMeusEnvios", () => {
  it("pede ao banco só os últimos 30 dias, em vez de filtrar na tela", () => {
    const { servico, cortes } = montar(null);
    const agora = new Date("2026-10-31T12:00:00Z");
    servico.escutarMeusEnvios("u1", () => {}, () => {}, agora);
    expect(cortes).toEqual([{ usuarioId: "u1", desde: new Date("2026-10-01T12:00:00Z") }]);
  });
});
