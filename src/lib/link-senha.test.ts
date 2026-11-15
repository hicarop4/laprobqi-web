import { describe, expect, it } from "vitest";

import { configuracaoLinkSenha } from "./link-senha";

describe("configuracaoLinkSenha", () => {
  it("faz o link de acesso abrir a tela de definir senha do próprio sistema", () => {
    expect(configuracaoLinkSenha("http://localhost:3000")).toEqual({
      url: "http://localhost:3000/definir-senha",
      handleCodeInApp: true,
    });
  });
});
