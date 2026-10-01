import { describe, expect, it } from "vitest";

import { ROTA_INICIAL, destinoSeguro } from "./redirecionamento";

/** Para onde o navegador iria de fato, a partir do app. */
function abriria(destino: string): string {
  return new URL(destino, "http://localhost:3000").origin;
}

describe("destinoSeguro", () => {
  it("mantém caminhos internos, com query e âncora", () => {
    expect(destinoSeguro("/estoque?categoria=COM")).toBe("/estoque?categoria=COM");
    expect(destinoSeguro("/membros#lista")).toBe("/membros#lista");
  });

  it("usa o início quando não há destino", () => {
    expect(destinoSeguro(null)).toBe(ROTA_INICIAL);
    expect(destinoSeguro(undefined)).toBe(ROTA_INICIAL);
    expect(destinoSeguro("")).toBe(ROTA_INICIAL);
  });

  it("recusa endereços externos (open redirect)", () => {
    expect(destinoSeguro("https://site-falso.com")).toBe(ROTA_INICIAL);
    expect(destinoSeguro("//site-falso.com")).toBe(ROTA_INICIAL);
    expect(destinoSeguro("/\\site-falso.com")).toBe(ROTA_INICIAL);
    expect(destinoSeguro("javascript:alert(1)")).toBe(ROTA_INICIAL);
  });

  it.each([
    ["TAB", "/\t/site-falso.com"],
    ["LF", "/\n/site-falso.com"],
    ["CRLF", "/\r\n/site-falso.com"],
  ])("recusa caractere de controle (%s), que o parser de URL descartaria", (_, next) => {
    // Sem a correção, o navegador abriria site-falso.com.
    expect(abriria(next)).not.toBe("http://localhost:3000");
    expect(destinoSeguro(next)).toBe(ROTA_INICIAL);
  });

  it("recusa os demais caracteres de controle", () => {
    expect(destinoSeguro("/\u0000/estoque")).toBe(ROTA_INICIAL);
    expect(destinoSeguro("/estoque\u007F")).toBe(ROTA_INICIAL);
  });

  it("recusa caminho que a normalização transformaria em outro domínio", () => {
    // `/..//site` normaliza para o caminho `//site`, lido como endereço externo.
    expect(abriria("/..//site-falso.com")).toBe("http://localhost:3000");
    expect(abriria(new URL("/..//site-falso.com", "http://x").pathname)).not.toBe(
      "http://localhost:3000",
    );
    expect(destinoSeguro("/..//site-falso.com")).toBe(ROTA_INICIAL);
  });

  it("nenhum destino aceito sai da origem do app", () => {
    const tentativas = [
      "/%09/site-falso.com",
      "/%2F%2Fsite-falso.com",
      "/..//site-falso.com",
      "/../..//site-falso.com",
      "/a/..//site-falso.com",
      "/./\\site-falso.com",
      "/a/../../site-falso.com",
      "/.%2e//site-falso.com",
    ];
    for (const next of tentativas) {
      expect(abriria(destinoSeguro(next))).toBe("http://localhost:3000");
    }
  });

  it("não volta para o próprio login", () => {
    expect(destinoSeguro("/login")).toBe(ROTA_INICIAL);
    expect(destinoSeguro("/login/")).toBe(ROTA_INICIAL);
    expect(destinoSeguro("/login?next=/estoque")).toBe(ROTA_INICIAL);
  });
});
