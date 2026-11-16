import { describe, expect, it } from "vitest";

import { desfazerTrocaDoAndroid } from "./documentos";

const URL_PASTA = "https://drive.google.com/drive/folders/x";

describe("desfazerTrocaDoAndroid", () => {
  it("destroca o documento gravado pelo Android (instruções, data e e-mail fora do lugar)", () => {
    // Como o Android grava: instruções em ultimaAtualizacao, data em
    // atualizadoPor e e-mail em instrucoes.
    expect(
      desfazerTrocaDoAndroid({
        urlPastaGoogleDrive: URL_PASTA,
        ultimaAtualizacao: "POPs dos equipamentos",
        atualizadoPor: "26/11/2025 09:41",
        instrucoes: "coordenador@ufv.br",
      }),
    ).toEqual({
      urlPastaGoogleDrive: URL_PASTA,
      instrucoes: "POPs dos equipamentos",
      ultimaAtualizacao: "26/11/2025 09:41",
      atualizadoPor: "coordenador@ufv.br",
    });
  });

  it("sem instruções no Android, fica sem instruções", () => {
    const corrigido = desfazerTrocaDoAndroid({
      urlPastaGoogleDrive: URL_PASTA,
      ultimaAtualizacao: "",
      atualizadoPor: "26/11/2025 09:41",
      instrucoes: "coordenador@ufv.br",
    });
    expect(corrigido.instrucoes).toBe("");
    expect(corrigido.atualizadoPor).toBe("coordenador@ufv.br");
  });

  it("não mexe no documento gravado pela web, com os campos no lugar certo", () => {
    const daWeb = {
      urlPastaGoogleDrive: URL_PASTA,
      instrucoes: "POPs dos equipamentos",
      ultimaAtualizacao: "15/11/2026 22:10",
      atualizadoPor: "coordenador@ufv.br",
    };
    expect(desfazerTrocaDoAndroid(daWeb)).toEqual(daWeb);
  });
});
