import { beforeEach, describe, expect, it, vi } from "vitest";

// O onSnapshot falso guarda o callback para o teste entregar retratos à mão.
const estado = vi.hoisted(() => ({
  entregar: undefined as ((retrato: unknown) => void) | undefined,
  opcoes: undefined as unknown,
}));
vi.mock("firebase/firestore", () => ({
  onSnapshot: (_alvo: unknown, opcoes: unknown, aoRetrato: (retrato: unknown) => void) => {
    estado.opcoes = opcoes;
    estado.entregar = aoRetrato;
    return () => {};
  },
}));

import { escutarConfirmado } from "./escuta";

const retrato = (fromCache: boolean, id: string) => ({ id, metadata: { fromCache } });

describe("escutarConfirmado", () => {
  let recebidos: string[];

  beforeEach(() => {
    recebidos = [];
    escutarConfirmado(
      { type: "query" } as never,
      ((r: { id: string }) => recebidos.push(r.id)) as never,
      () => {},
    );
  });

  it("pede o aviso de mudança de metadados, para saber quando o servidor confirmou", () => {
    expect(estado.opcoes).toEqual({ includeMetadataChanges: true });
  });

  it("ignora o retrato que veio só do cache e entrega o do servidor", () => {
    estado.entregar!(retrato(true, "cache-velho"));
    expect(recebidos).toEqual([]);
    estado.entregar!(retrato(false, "servidor"));
    expect(recebidos).toEqual(["servidor"]);
  });

  it("depois da confirmação, entrega também as mudanças vindas do cache (offline, gravação local)", () => {
    estado.entregar!(retrato(false, "servidor"));
    estado.entregar!(retrato(true, "mudanca-local"));
    expect(recebidos).toEqual(["servidor", "mudanca-local"]);
  });
});
