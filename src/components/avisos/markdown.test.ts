import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Markdown } from "./markdown";

const html = (texto: string) => renderToStaticMarkup(createElement(Markdown, { texto }));

/**
 * O markdown é escrito por membros e lido por todos: cada caso aqui é uma
 * tentativa de executar código no navegador de quem abre o mural (XSS).
 */
describe("Markdown — proteção contra XSS", () => {
  it("formata negrito, listas, links e imagens https", () => {
    const saida = html("**oi**\n\n- item\n\n[site](https://ufv.br) ![logo](https://ufv.br/logo.png)");
    expect(saida).toContain("<strong>oi</strong>");
    expect(saida).toContain("<li>item</li>");
    expect(saida).toContain('href="https://ufv.br/"');
    expect(saida).toContain('rel="noopener noreferrer nofollow ugc"');
    expect(saida).toContain('src="https://ufv.br/logo.png"');
  });

  it("descarta HTML cru: script, img com onerror, iframe e atributos de evento", () => {
    const saida = html(
      '<script>alert(1)</script>\n\n<img src=x onerror="alert(1)">\n\n<iframe src="https://mal.com"></iframe>\n\n<a href="#" onclick="alert(1)">x</a>',
    );
    expect(saida).not.toMatch(/<script|<iframe|onerror|onclick/i);
  });

  it("recusa links javascript:, data: e vbscript:, mesmo disfarçados", () => {
    const saida = html(
      "[a](javascript:alert(1)) [b](JaVaScRiPt:alert(1)) [c](data:text/html,<script>alert(1)</script>) [d](vbscript:msgbox) [e](<javascript:alert(1)>)",
    );
    expect(saida).not.toMatch(/javascript:|data:|vbscript:/i);
    expect(saida).not.toContain("<a ");
  });

  it("recusa imagens que não sejam https", () => {
    const saida = html("![x](http://site.com/a.png) ![y](data:image/svg+xml;base64,PHN2Zz4=) ![z](javascript:alert(1))");
    expect(saida).not.toContain("<img");
  });

  it("exibe tachado, listas de tarefas e tabelas que a barra de formatação gera", () => {
    const saida = html("~~velho~~\n\n- [x] feito\n- [ ] falta\n\n| A | B |\n| --- | --- |\n| 1 | 2 |");
    expect(saida).toContain("<del");
    expect(saida).toMatch(/<input[^>]*type="checkbox"[^>]*checked/);
    expect(saida).toContain("<table");
  });

  it("escapa o texto comum", () => {
    expect(html('Use 2 < 3 && "aspas"')).toContain("2 &lt; 3 &amp;&amp; ");
  });
});
