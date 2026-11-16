import { describe, expect, it } from "vitest";

import {
  UNIDADES_PRODUTO,
  abaixoDoMinimo,
  arredondarQuantidade,
  codigoDaCategoria,
  diasParaVencer,
  filtrarProdutos,
  lerQuantidade,
  linhasInventario,
  normalizarUnidade,
  podeRegistrarSaida,
  temAlerta,
  validadeProxima,
  vencido,
  type Produto,
} from "./produto";

function produto(campos: Partial<Produto> = {}): Produto {
  return {
    nome: "Glicose",
    codigo: "ACU-01",
    categoria: "Açúcares",
    tipo: "Açúcares",
    cor: "Rosa",
    hexColor: "#F48FB1",
    quantidade: 10,
    unidade: "g",
    validade: null,
    observacoes: "",
    ...campos,
  };
}

describe("abaixoDoMinimo (RF-12)", () => {
  it("não alerta quando não há mínimo definido", () => {
    expect(abaixoDoMinimo(produto({ quantidade: 0 }))).toBe(false);
  });

  it("alerta só quando a quantidade fica abaixo do mínimo", () => {
    expect(abaixoDoMinimo(produto({ quantidade: 4, quantidadeMinima: 5 }))).toBe(true);
    expect(abaixoDoMinimo(produto({ quantidade: 5, quantidadeMinima: 5 }))).toBe(false);
  });
});

describe("validadeProxima (RF-12)", () => {
  const agora = new Date(2026, 9, 1);

  it("alerta dentro de 30 dias por padrão", () => {
    expect(validadeProxima(produto({ validade: new Date(2026, 9, 31) }), undefined, agora)).toBe(
      true,
    );
    expect(validadeProxima(produto({ validade: new Date(2026, 10, 5) }), undefined, agora)).toBe(
      false,
    );
  });

  it("respeita o período configurado", () => {
    const validade = new Date(2026, 10, 5);
    expect(validadeProxima(produto({ validade }), 60, agora)).toBe(true);
  });

  it("alerta produto já vencido e ignora produto sem validade", () => {
    expect(validadeProxima(produto({ validade: new Date(2026, 8, 1) }), 30, agora)).toBe(true);
    expect(validadeProxima(produto(), 30, agora)).toBe(false);
  });
});

describe("podeRegistrarSaida", () => {
  it("exige quantidade positiva", () => {
    expect(podeRegistrarSaida(produto({ quantidade: 0 }))).toBe(false);
    expect(podeRegistrarSaida(produto({ quantidade: 0.5 }))).toBe(true);
  });
});

describe("normalizarUnidade (RF-11)", () => {
  it("mantém as unidades padronizadas", () => {
    for (const unidade of UNIDADES_PRODUTO) expect(normalizarUnidade(unidade)).toBe(unidade);
  });

  it("reconhece grafias livres gravadas pelo Android", () => {
    expect(normalizarUnidade(" Kg ")).toBe("kg");
    expect(normalizarUnidade("ml")).toBe("mL");
    expect(normalizarUnidade("Litros")).toBe("L");
    expect(normalizarUnidade("gramas")).toBe("g");
    expect(normalizarUnidade("und.")).toBe("un");
    // "U" é atividade enzimática, e não pode ser confundido com "un" (itens).
    expect(normalizarUnidade("U")).toBe("U");
    expect(normalizarUnidade("un")).toBe("un");
  });

  it("devolve null para texto desconhecido ou vazio", () => {
    expect(normalizarUnidade("pote")).toBeNull();
    expect(normalizarUnidade("")).toBeNull();
    expect(normalizarUnidade(null)).toBeNull();
  });
});

describe("codigoDaCategoria", () => {
  it("mantém códigos conhecidos e manda o resto para IND, como o Android", () => {
    expect(codigoDaCategoria("ENZ")).toBe("ENZ");
    expect(codigoDaCategoria("xyz")).toBe("IND");
    expect(codigoDaCategoria(undefined)).toBe("IND");
    expect(codigoDaCategoria("toString")).toBe("IND");
  });
});

describe("lerQuantidade", () => {
  it("aceita vírgula ou ponto decimal", () => {
    expect(lerQuantidade("10,5")).toBe(10.5);
    expect(lerQuantidade(" 2.25 ")).toBe(2.25);
    expect(lerQuantidade("3")).toBe(3);
  });

  it("devolve null para o que não é número", () => {
    for (const texto of ["", "abc", "1e3", "-2", "1.000,5"]) expect(lerQuantidade(texto)).toBeNull();
  });
});

describe("arredondarQuantidade", () => {
  it("elimina o resíduo de ponto flutuante", () => {
    expect(arredondarQuantidade(0.1 + 0.2)).toBe(0.3);
  });

  it("não transforma um número enorme em Infinity", () => {
    expect(arredondarQuantidade(1e303)).toBe(1e303);
  });
});

describe("vencido e temAlerta (RF-12)", () => {
  const agora = new Date(2026, 9, 1);

  it("conta os dias do calendário até a validade", () => {
    const agoraUtc = new Date("2026-10-01T15:00:00Z");
    expect(diasParaVencer(produto({ validade: new Date("2026-10-01T03:00:00Z") }), agoraUtc)).toBe(0);
    expect(diasParaVencer(produto({ validade: new Date("2026-10-11T03:00:00Z") }), agoraUtc)).toBe(10);
    expect(diasParaVencer(produto({ validade: new Date("2026-09-30T03:00:00Z") }), agoraUtc)).toBe(-1);
    expect(diasParaVencer(produto(), agoraUtc)).toBeNull();
  });

  it("vencido só quando o dia da validade já passou", () => {
    expect(vencido(produto({ validade: new Date(2026, 8, 30) }), agora)).toBe(true);
    expect(vencido(produto({ validade: new Date(2026, 9, 2) }), agora)).toBe(false);
    expect(vencido(produto({ validade: new Date("2026-10-01T03:00:00Z") }), new Date("2026-10-01T20:00:00Z"))).toBe(false);
    expect(vencido(produto(), agora)).toBe(false);
  });

  it("junta estoque baixo e validade próxima", () => {
    expect(temAlerta(produto({ quantidade: 1, quantidadeMinima: 2 }), 30, agora)).toBe(true);
    expect(temAlerta(produto({ validade: new Date(2026, 9, 10) }), 30, agora)).toBe(true);
    expect(temAlerta(produto({ validade: new Date(2026, 9, 10) }), 7, agora)).toBe(false);
  });
});

describe("filtrarProdutos", () => {
  const lista = [
    produto({ nome: "Ácido Sulfúrico", codigo: "COM" }),
    produto({ nome: "Glicose", codigo: "ACU" }),
  ];

  it("busca sem diferenciar acentos e filtra pela categoria", () => {
    expect(filtrarProdutos(lista, "acido").map((p) => p.nome)).toEqual(["Ácido Sulfúrico"]);
    expect(filtrarProdutos(lista, "", "ACU").map((p) => p.nome)).toEqual(["Glicose"]);
    expect(filtrarProdutos(lista, "glicose", "COM")).toEqual([]);
  });
});

describe("linhasInventario (RF-13)", () => {
  it("segue as colunas do CSV do Android, mais o estoque mínimo", () => {
    const validade = new Date("2026-12-31T03:00:00Z");
    expect(linhasInventario([produto({ validade, quantidadeMinima: 2 })])).toEqual([
      ["Glicose", "Açúcares", "Açúcares", 10, "g", "2026-12-31", "", "ACU-01", "Rosa", 2],
    ]);
    expect(linhasInventario([produto()])[0]?.[5]).toBe("");
  });
});
