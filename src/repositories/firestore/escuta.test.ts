import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// O onSnapshot falso guarda o callback para o teste entregar retratos à mão.
const estado = vi.hoisted(() => ({
  entregar: undefined as ((retrato: unknown) => void) | undefined,
  opcoes: undefined as unknown,
  cancelados: 0,
}));
vi.mock("firebase/firestore", () => ({
  onSnapshot: (_alvo: unknown, opcoes: unknown, aoRetrato: (retrato: unknown) => void) => {
    estado.opcoes = opcoes;
    estado.entregar = aoRetrato;
    return () => {
      estado.cancelados++;
    };
  },
}));

import { escutarConfirmado } from "./escuta";

const retrato = (fromCache: boolean, id: string) => ({ id, metadata: { fromCache } });

function escutar(recebidos: string[]) {
  return escutarConfirmado(
    { type: "query" } as never,
    ((r: { id: string }) => recebidos.push(r.id)) as never,
    () => {},
  );
}

describe("escutarConfirmado", () => {
  let recebidos: string[];

  beforeEach(() => {
    recebidos = [];
    escutar(recebidos);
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

describe("escutarConfirmado sem internet", () => {
  let janela: EventTarget;
  let online: boolean;

  beforeEach(() => {
    janela = new EventTarget();
    online = true;
    vi.stubGlobal("window", janela);
    vi.stubGlobal("navigator", {
      get onLine() {
        return online;
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("aberto já offline, entrega o cache em vez de ficar no esqueleto para sempre", () => {
    online = false;
    const recebidos: string[] = [];
    escutar(recebidos);
    estado.entregar!(retrato(true, "cache"));
    expect(recebidos).toEqual(["cache"]);
  });

  it("se a conexão cai antes da resposta do servidor, entrega o cache segurado", () => {
    const recebidos: string[] = [];
    escutar(recebidos);
    estado.entregar!(retrato(true, "cache"));
    expect(recebidos).toEqual([]);
    online = false;
    janela.dispatchEvent(new Event("offline"));
    expect(recebidos).toEqual(["cache"]);
  });

  it("depois que o servidor confirmou, cair a conexão não reentrega nada", () => {
    const recebidos: string[] = [];
    escutar(recebidos);
    estado.entregar!(retrato(true, "cache"));
    estado.entregar!(retrato(false, "servidor"));
    janela.dispatchEvent(new Event("offline"));
    expect(recebidos).toEqual(["servidor"]);
  });

  it("ao encerrar a escuta, para de ouvir a queda de conexão", () => {
    const recebidos: string[] = [];
    const cancelar = escutar(recebidos);
    estado.entregar!(retrato(true, "cache"));
    const antes = estado.cancelados;
    cancelar();
    expect(estado.cancelados).toBe(antes + 1);
    janela.dispatchEvent(new Event("offline"));
    expect(recebidos).toEqual([]);
  });
});
