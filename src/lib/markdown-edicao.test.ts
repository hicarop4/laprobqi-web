import { describe, expect, it } from "vitest";

import { aplicarEdicao, aplicarFormato, type Formato } from "./markdown-edicao";

const EXEMPLOS = { texto: "texto", link: "link", imagem: "descrição", codigo: "código", coluna: "Coluna" };

/** Aplica o formato e devolve o texto final e o trecho selecionado. */
function formatar(texto: string, inicio: number, fim: number, formato: Formato) {
  const edicao = aplicarFormato(texto, inicio, fim, formato, EXEMPLOS);
  const final = aplicarEdicao(texto, edicao);
  return { final, selecionado: final.slice(...edicao.selecao) };
}

describe("aplicarFormato — negrito, itálico, tachado e código", () => {
  it("envolve a seleção e mantém só a palavra selecionada", () => {
    expect(formatar("olá mundo", 4, 9, "negrito")).toEqual({ final: "olá **mundo**", selecionado: "mundo" });
    expect(formatar("olá mundo", 4, 9, "italico").final).toBe("olá _mundo_");
    expect(formatar("olá mundo", 4, 9, "tachado").final).toBe("olá ~~mundo~~");
    expect(formatar("olá mundo", 4, 9, "codigo").final).toBe("olá `mundo`");
  });

  it("sem seleção, insere um exemplo selecionado", () => {
    expect(formatar("oi ", 3, 3, "negrito")).toEqual({ final: "oi **texto**", selecionado: "texto" });
  });

  it("clicar de novo desfaz, com a marca dentro ou em volta da seleção", () => {
    expect(formatar("olá **mundo**", 4, 13, "negrito").final).toBe("olá mundo");
    expect(formatar("olá **mundo**", 6, 11, "negrito")).toEqual({ final: "olá mundo", selecionado: "mundo" });
  });
});

describe("aplicarFormato — formatos de linha", () => {
  it("transforma cada linha selecionada em item de lista e desfaz no segundo clique", () => {
    const { final } = formatar("a\nb\nc", 0, 5, "lista");
    expect(final).toBe("- a\n- b\n- c");
    expect(formatar(final, 0, final.length, "lista").final).toBe("a\nb\nc");
  });

  it("numera as linhas em ordem", () => {
    expect(formatar("a\nb", 0, 3, "numerada").final).toBe("1. a\n2. b");
    expect(formatar("1. a\n2. b", 0, 9, "numerada").final).toBe("a\nb");
  });

  it("age na linha inteira mesmo com o cursor no meio dela", () => {
    expect(formatar("primeira\nsegunda", 12, 12, "citacao").final).toBe("primeira\n> segunda");
    expect(formatar("tarefa", 2, 2, "tarefas").final).toBe("- [ ] tarefa");
  });

  it("troca o nível do título em vez de acumular", () => {
    expect(formatar("Título", 0, 0, "titulo").final).toBe("## Título");
    expect(formatar("## Título", 0, 0, "subtitulo").final).toBe("### Título");
  });
});

describe("aplicarFormato — links, imagens e blocos", () => {
  it("link e imagem usam a seleção como texto e selecionam o endereço para colar", () => {
    expect(formatar("veja o site", 7, 11, "link")).toEqual({
      final: "veja o [site](https://)",
      selecionado: "https://",
    });
    expect(formatar("", 0, 0, "imagem")).toEqual({ final: "![descrição](https://)", selecionado: "https://" });
  });

  it("usa a legenda e o endereço digitados no mini-popup, e o padrão no campo vazio", () => {
    const comTudo = aplicarFormato("", 0, 0, "imagem", EXEMPLOS, {
      rotulo: "Bancada",
      url: "https://ufv.br/b.png",
    });
    expect(aplicarEdicao("", comTudo)).toBe("![Bancada](https://ufv.br/b.png)");
    expect(comTudo.selecao).toEqual([32, 32]);

    const soEndereco = aplicarFormato("", 0, 0, "imagem", EXEMPLOS, { rotulo: " ", url: "https://ufv.br/b.png" });
    expect(aplicarEdicao("", soEndereco)).toBe("![descrição](https://ufv.br/b.png)");

    const soTexto = aplicarFormato("", 0, 0, "link", EXEMPLOS, { rotulo: "Planilha", url: "" });
    const final = aplicarEdicao("", soTexto);
    expect(final).toBe("[Planilha](https://)");
    expect(final.slice(...soTexto.selecao)).toBe("https://");
  });

  it("imagem entra em parágrafo próprio, sem apagar o texto selecionado", () => {
    const edicao = aplicarFormato("- dois", 2, 6, "imagem", EXEMPLOS, { url: "https://ufv.br/a.png" });
    expect(aplicarEdicao("- dois", edicao)).toBe("- dois\n\n![descrição](https://ufv.br/a.png)");
  });

  it("bloco de código, linha e tabela ficam em parágrafo próprio", () => {
    expect(formatar("antes", 5, 5, "linha").final).toBe("antes\n\n---");
    expect(formatar("x = 1", 0, 5, "blocoCodigo")).toEqual({ final: "```\nx = 1\n```", selecionado: "x = 1" });
    const tabela = formatar("Tabela:", 7, 7, "tabela");
    expect(tabela.final).toBe("Tabela:\n\n| Coluna 1 | Coluna 2 |\n| --- | --- |\n|  |  |");
    expect(tabela.selecionado).toBe("Coluna 1");
  });
});
