import { describe, expect, it } from "vitest";

import {
  UNIDADES_PRODUTO,
  abaixoDoMinimo,
  normalizarUnidade,
  podeRegistrarSaida,
  validadeProxima,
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
  });

  it("devolve null para texto desconhecido ou vazio", () => {
    expect(normalizarUnidade("pote")).toBeNull();
    expect(normalizarUnidade("")).toBeNull();
    expect(normalizarUnidade(null)).toBeNull();
  });
});
