import { describe, expect, it } from "vitest";

import { DocumentosService, LinkPastaInvalidoError } from "./documentos.service";
import type { ConfiguracaoDocumentos } from "@/models/documentos";

function montar() {
  const salvos: ConfiguracaoDocumentos[] = [];
  const service = new DocumentosService({
    escutarDocumentos: () => () => {},
    salvarDocumentos: async (c) => {
      salvos.push(c);
    },
  });
  return { service, salvos };
}

describe("DocumentosService.salvar (RF-16)", () => {
  it("grava o link com data e autor no formato do Android", async () => {
    const { service, salvos } = montar();
    await service.salvar(
      { url: " https://drive.google.com/drive/folders/abc ", instrucoes: " POPs " },
      "coord@ufv.br",
      new Date("2026-11-02T13:05:00Z"),
    );
    expect(salvos).toEqual([
      {
        urlPastaGoogleDrive: "https://drive.google.com/drive/folders/abc",
        instrucoes: "POPs",
        ultimaAtualizacao: "02/11/2026 10:05",
        atualizadoPor: "coord@ufv.br",
      },
    ]);
  });

  it("recusa link vazio ou que não é http(s)", async () => {
    const { service, salvos } = montar();
    for (const url of ["", "drive.google.com/x", "javascript:alert(1)"]) {
      await expect(service.salvar({ url, instrucoes: "" }, "c@ufv.br")).rejects.toBeInstanceOf(
        LinkPastaInvalidoError,
      );
    }
    expect(salvos).toHaveLength(0);
  });
});
