import { describe, expect, it } from "vitest";

import {
  ArquivoNaoCsvError,
  CsvMalformadoError,
  decodificarCsv,
  gerarCsv,
  lerCsv,
  linhaVazia,
} from "./csv";

const BOM = String.fromCharCode(0xfeff);

/** Bytes de um texto numa codificação de 1 byte por caractere (Latin-1/Windows-1252). */
const latin1 = (texto: string) => Uint8Array.from(texto, (c) => c.charCodeAt(0)).buffer;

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

describe("lerCsv", () => {
  it("lê o que gerarCsv escreve", () => {
    const csv = gerarCsv(
      ["Nome", "Obs"],
      [
        ['Ácido "P.A."', "linha\nnova"],
        ["Sais, diversos", 2.5],
      ],
    );
    expect(lerCsv(csv)).toEqual([
      ["Nome", "Obs"],
      ['Ácido "P.A."', "linha\nnova"],
      ["Sais, diversos", "2.5"],
    ]);
  });

  it("aceita ponto e vírgula e BOM, e descarta as linhas vazias do fim", () => {
    expect(lerCsv(`${BOM}Nome;Quantidade\r\nGlicose;2,5\r\n;\r\n\r\n`)).toEqual([
      ["Nome", "Quantidade"],
      ["Glicose", "2,5"],
    ]);
  });

  it("mantém as linhas vazias do meio, para a numeração bater com a planilha", () => {
    expect(lerCsv("Nome\nA\n\nB\n")).toEqual([["Nome"], ["A"], [""], ["B"]]);
  });

  it('aceita tabulação ("Texto Unicode" do Excel)', () => {
    expect(lerCsv("Nome\tQtd\r\nÁgar, bacteriológico\t250")).toEqual([
      ["Nome", "Qtd"],
      ["Ágar, bacteriológico", "250"],
    ]);
  });

  it("aceita quebra de linha só com CR (Excel antigo do Mac)", () => {
    expect(lerCsv("Nome,Qtd\rA,1\rB,2")).toEqual([
      ["Nome", "Qtd"],
      ["A", "1"],
      ["B", "2"],
    ]);
  });

  it("escolhe o separador sem contar vírgulas entre aspas no cabeçalho", () => {
    expect(lerCsv('"Nome, completo";Qtd\nGlicose;2,5')).toEqual([
      ["Nome, completo", "Qtd"],
      ["Glicose", "2,5"],
    ]);
  });

  it("detecta o separador pelas linhas de dados quando o cabeçalho tem uma coluna só", () => {
    expect(lerCsv("Nome\nGlicose;2,5\nSacarose;1")).toEqual([
      ["Nome"],
      ["Glicose", "2,5"],
      ["Sacarose", "1"],
    ]);
  });

  it("detecta o separador pela primeira linha preenchida", () => {
    expect(lerCsv("\n\nNome;Qtd\nA;1,5")).toEqual([[""], [""], ["Nome", "Qtd"], ["A", "1,5"]]);
  });

  it("lê aspas no meio da célula como texto, sem abrir uma célula entre aspas", () => {
    expect(lerCsv('Nome,Obs\nTubo 5" x 10,ok\nB,2')).toEqual([
      ["Nome", "Obs"],
      ['Tubo 5" x 10', "ok"],
      ["B", "2"],
    ]);
  });

  it("aceita aspas escapadas e células vazias entre aspas", () => {
    expect(lerCsv('a,b,c\n"",""""," x "')).toEqual([
      ["a", "b", "c"],
      ["", '"', " x "],
    ]);
  });

  it("devolve as células que faltam ou sobram como vieram", () => {
    expect(lerCsv("a,b,c\n1\n1,2,3,4")).toEqual([["a", "b", "c"], ["1"], ["1", "2", "3", "4"]]);
  });

  it("recusa aspas que nunca fecham, apontando a linha", () => {
    const erro = (() => {
      try {
        lerCsv('Nome,Obs\nA,1\nB,"sem fim\nC,3');
      } catch (e) {
        return e;
      }
    })();
    expect(erro).toBeInstanceOf(CsvMalformadoError);
    expect((erro as CsvMalformadoError).linha).toBe(3);
  });

  it("devolve lista vazia para arquivo vazio ou só com linhas em branco", () => {
    expect(lerCsv("")).toEqual([]);
    expect(lerCsv(`${BOM}\r\n \r\n`)).toEqual([]);
  });
});

describe("linhaVazia", () => {
  it("considera vazia a linha só com espaços", () => {
    expect(linhaVazia(["", "  ", "\t"])).toBe(true);
    expect(linhaVazia(["", "x"])).toBe(false);
    expect(linhaVazia([])).toBe(true);
  });
});

describe("decodificarCsv", () => {
  it("lê UTF-8, com ou sem BOM", () => {
    const bytes = new TextEncoder().encode("Nome\nÁcido Cítrico").buffer;
    expect(decodificarCsv(bytes)).toBe("Nome\nÁcido Cítrico");
    const comBom = new TextEncoder().encode(`${BOM}Nome`).buffer;
    expect(lerCsv(decodificarCsv(comBom))).toEqual([["Nome"]]);
  });

  it("lê como Windows-1252 o CSV que o Excel salva sem UTF-8", () => {
    expect(decodificarCsv(latin1("Nome;Obs\r\nÁcido Cítrico;Ação"))).toBe(
      "Nome;Obs\r\nÁcido Cítrico;Ação",
    );
  });

  it("lê UTF-16 com BOM, nas duas ordens de bytes", () => {
    const texto = "Nome\tQtd\r\nÁgar\t1";
    const le = new Uint8Array(2 + texto.length * 2);
    const be = new Uint8Array(2 + texto.length * 2);
    le.set([0xff, 0xfe]);
    be.set([0xfe, 0xff]);
    [...texto].forEach((c, i) => {
      const codigo = c.charCodeAt(0);
      le.set([codigo & 0xff, codigo >> 8], 2 + i * 2);
      be.set([codigo >> 8, codigo & 0xff], 2 + i * 2);
    });
    expect(lerCsv(decodificarCsv(le.buffer))).toEqual([
      ["Nome", "Qtd"],
      ["Ágar", "1"],
    ]);
    expect(decodificarCsv(be.buffer)).toBe(decodificarCsv(le.buffer));
  });

  it("recusa planilhas .xlsx e .xls", () => {
    const xlsx = Uint8Array.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]).buffer;
    const xls = Uint8Array.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1]).buffer;
    expect(() => decodificarCsv(xlsx)).toThrow(ArquivoNaoCsvError);
    expect(() => decodificarCsv(xls)).toThrow(ArquivoNaoCsvError);
  });

  it("aceita arquivo vazio", () => {
    expect(decodificarCsv(new ArrayBuffer(0))).toBe("");
  });
});
