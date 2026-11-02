import { describe, expect, it } from "vitest";

import { gerarCsv } from "./csv";

describe("gerarCsv", () => {
  it("separa por vírgula e linhas por CRLF", () => {
    expect(gerarCsv(["Nome", "Qtd"], [["Glicose", 2.5]])).toBe("Nome,Qtd\r\nGlicose,2.5");
  });

  it("põe entre aspas só as células com vírgula, aspas ou quebra de linha", () => {
    expect(gerarCsv(["a"], [['Ácido "P.A."'], ["Sais, diversos"], ["linha\nnova"]])).toBe(
      'a\r\n"Ácido ""P.A."""\r\n"Sais, diversos"\r\n"linha\nnova"',
    );
  });

  it("deixa vazias as células nulas", () => {
    expect(gerarCsv(["a", "b"], [[null, undefined]])).toBe("a,b\r\n,");
  });

  it("neutraliza textos que a planilha leria como fórmula", () => {
    expect(gerarCsv(["a"], [["=HYPERLINK(1)"], ["+1"], ["@soma"]])).toBe(
      "a\r\n'=HYPERLINK(1)\r\n'+1\r\n'@soma",
    );
  });

  it("não altera números negativos", () => {
    expect(gerarCsv(["a"], [[-1]])).toBe("a\r\n-1");
  });
});
