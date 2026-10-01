import { describe, expect, it } from "vitest";

import { urlExternaSegura } from "./url-segura";

describe("urlExternaSegura", () => {
  it("aceita links http e https, como os do Google Drive", () => {
    const pop = "https://drive.google.com/file/d/EXEMPLO-POP-001/view";
    expect(urlExternaSegura(pop)).toBe(pop);
    expect(urlExternaSegura("http://exemplo.ufv.br/pop.pdf")).toBe("http://exemplo.ufv.br/pop.pdf");
    expect(urlExternaSegura("  https://ufv.br  ")).toBe("https://ufv.br/");
  });

  it.each([
    "javascript:alert(document.cookie)",
    " JavaScript:alert(1)",
    "java\tscript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:msgbox(1)",
    "file:///C:/Windows/win.ini",
  ])("recusa esquema perigoso: %s", (valor) => {
    expect(urlExternaSegura(valor)).toBeUndefined();
  });

  it("recusa link relativo, vazio ou que não é texto", () => {
    expect(urlExternaSegura("/inicio")).toBeUndefined();
    expect(urlExternaSegura("drive.google.com/x")).toBeUndefined();
    expect(urlExternaSegura("")).toBeUndefined();
    expect(urlExternaSegura(undefined)).toBeUndefined();
    expect(urlExternaSegura(42)).toBeUndefined();
  });
});
