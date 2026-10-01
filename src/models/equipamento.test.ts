import { describe, expect, it } from "vitest";

import { StatusEquipamento, filtrarPorNome, type Equipamento } from "./equipamento";

const lista: Equipamento[] = ["Autoclave", "Centrífuga", "Espectrofotômetro"].map((nome) => ({
  id: nome,
  nome,
  descricao: "",
  status: StatusEquipamento.DISPONIVEL,
  emManutencao: false,
}));

describe("filtrarPorNome (RF-06)", () => {
  it("devolve tudo com busca vazia", () => {
    expect(filtrarPorNome(lista, "  ")).toHaveLength(3);
  });

  it("ignora maiúsculas e acentos", () => {
    expect(filtrarPorNome(lista, "CENTRIFUGA").map((e) => e.nome)).toEqual(["Centrífuga"]);
    expect(filtrarPorNome(lista, "fotometro").map((e) => e.nome)).toEqual(["Espectrofotômetro"]);
  });

  it("encontra por trecho do nome", () => {
    expect(filtrarPorNome(lista, "clav").map((e) => e.nome)).toEqual(["Autoclave"]);
  });
});
