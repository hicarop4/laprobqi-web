import { describe, expect, it } from "vitest";

import { ModulosService } from "./modulos.service";

describe("ModulosService", () => {
  it("grava só chaves de módulos existentes, sem repetir", async () => {
    const salvos: string[][] = [];
    const service = new ModulosService({
      escutarModulosOcultos: () => () => {},
      salvarModulosOcultos: async (chaves) => {
        salvos.push(chaves);
      },
    });
    await service.salvarOcultos(["pontos", "registros", "pontos", "inexistente"], "c1");
    expect(salvos).toEqual([["pontos", "registros"]]);
  });

  it("ignora chaves desconhecidas vindas do banco", () => {
    let recebido: string[] = [];
    const service = new ModulosService({
      escutarModulosOcultos: (aoReceber) => {
        aoReceber(["pontos", "antigo"]);
        return () => {};
      },
      salvarModulosOcultos: async () => {},
    });
    service.escutarOcultos((c) => (recebido = c), () => {});
    expect(recebido).toEqual(["pontos"]);
  });
});
