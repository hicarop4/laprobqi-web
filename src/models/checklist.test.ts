import { describe, expect, it } from "vitest";

import { checklistCompleto, normalizarItensChecklist } from "./checklist";

describe("checklistCompleto", () => {
  it("exige todos os itens marcados", () => {
    expect(checklistCompleto([{ item: "Bancada", feito: true }, { item: "Vidraria", feito: true }])).toBe(
      true,
    );
    expect(checklistCompleto([{ item: "Bancada", feito: true }, { item: "Vidraria", feito: false }])).toBe(
      false,
    );
  });

  it("não considera completo um checklist vazio", () => {
    expect(checklistCompleto([])).toBe(false);
  });
});

describe("normalizarItensChecklist", () => {
  it("tira espaços, descarta vazios e junta espaços internos", () => {
    expect(normalizarItensChecklist(["  Bancada   limpa ", "", "   "])).toEqual(["Bancada limpa"]);
  });

  it("descarta repetidos sem diferenciar maiúsculas, mantendo a ordem", () => {
    expect(normalizarItensChecklist(["Vidraria", "Bancada", "vidraria", "BANCADA"])).toEqual([
      "Vidraria",
      "Bancada",
    ]);
  });
});
