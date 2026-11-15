import { describe, expect, it } from "vitest";

import { urlExternaSegura, urlMarkdownSegura } from "./url-segura";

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

describe("urlMarkdownSegura", () => {
  it("aceita links http(s) e mailto, e imagens só https", () => {
    expect(urlMarkdownSegura("https://ufv.br", "link")).toBe("https://ufv.br/");
    expect(urlMarkdownSegura("mailto:lab@ufv.br", "link")).toBe("mailto:lab@ufv.br");
    expect(urlMarkdownSegura("https://ufv.br/a.png", "imagem")).toBe("https://ufv.br/a.png");
    expect(urlMarkdownSegura("http://ufv.br/a.png", "imagem")).toBeUndefined();
    expect(urlMarkdownSegura("mailto:lab@ufv.br", "imagem")).toBeUndefined();
  });

  it("recusa javascript:, data:, relativos e lixo", () => {
    for (const url of ["javascript:alert(1)", " JAVASCRIPT:alert(1)", "data:text/html,x", "/inicio", "", "nada"]) {
      expect(urlMarkdownSegura(url, "link")).toBeUndefined();
    }
  });
});
