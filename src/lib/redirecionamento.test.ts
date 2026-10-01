import { describe, expect, it } from "vitest";

import { ROTA_INICIAL, destinoSeguro } from "./redirecionamento";

describe("destinoSeguro", () => {
  it("mantém caminhos internos, com query", () => {
    expect(destinoSeguro("/estoque?categoria=COM")).toBe("/estoque?categoria=COM");
  });

  it("usa o início quando não há destino", () => {
    expect(destinoSeguro(null)).toBe(ROTA_INICIAL);
    expect(destinoSeguro("")).toBe(ROTA_INICIAL);
  });

  it("recusa endereços externos (open redirect)", () => {
    expect(destinoSeguro("https://site-falso.com")).toBe(ROTA_INICIAL);
    expect(destinoSeguro("//site-falso.com")).toBe(ROTA_INICIAL);
    expect(destinoSeguro("/\\site-falso.com")).toBe(ROTA_INICIAL);
  });

  it("não volta para o próprio login", () => {
    expect(destinoSeguro("/login")).toBe(ROTA_INICIAL);
    expect(destinoSeguro("/login?next=/estoque")).toBe(ROTA_INICIAL);
  });
});
