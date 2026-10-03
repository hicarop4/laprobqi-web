import { describe, expect, it } from "vitest";

import {
  CheckInAtivoError,
  ChecklistIncompletoError,
  ForaDoRaioError,
  NenhumCheckInAtivoError,
  PresencaService,
} from "./presenca.service";
import type { ChecklistVigente } from "./checklist.service";
import type { ItemChecklist } from "@/models/checklist";
import { LOCAL_LABORATORIO, StatusPresenca, type PresencaLab } from "@/models/presenca";
import { NivelAcesso, type Usuario } from "@/models/usuario";
import type { NovaEntrada, PresencaRepository } from "@/repositories/presenca.repository";

const ana: Usuario = { id: "u1", nome: "Ana", email: "ana@ufv.br", nivelAcesso: NivelAcesso.ALUNO };
const noLaboratorio = { ...LOCAL_LABORATORIO, precisao: 15 };
const longe = { latitude: LOCAL_LABORATORIO.latitude + 0.01, longitude: LOCAL_LABORATORIO.longitude, precisao: 15 };

const ativa: PresencaLab = {
  id: "p1",
  usuarioId: "u1",
  usuarioNome: "Ana",
  usuarioEmail: "ana@ufv.br",
  dataEntrada: "2026-10-10",
  horaEntrada: "08:30",
  dataSaida: "",
  horaSaida: "",
  status: StatusPresenca.PRESENTE,
};

function montar({
  presencaAtiva = null as PresencaLab | null,
  itens = ["Bancada", "Vidraria"],
} = {}) {
  const entradas: NovaEntrada[] = [];
  const saidas: { id: string; checklist: ItemChecklist[] }[] = [];
  const repo: PresencaRepository = {
    buscarPresencaAtiva: async () => presencaAtiva,
    registrarEntrada: async (entrada) => {
      entradas.push(entrada);
      return { ...ativa, id: "nova" };
    },
    registrarSaida: async (id, checklist) => {
      saidas.push({ id, checklist });
    },
    escutarPresencasDoUsuario: () => () => {},
  };
  const checklist = { obter: async (): Promise<ChecklistVigente> => ({ itens, provisorio: false }) };
  return { servico: new PresencaService(repo, checklist), entradas, saidas };
}

describe("PresencaService.fazerCheckIn (RF-04, RF-05)", () => {
  it("registra a entrada com os dados do usuário e a localização", async () => {
    const { servico, entradas } = montar();
    await servico.fazerCheckIn(ana, noLaboratorio);
    expect(entradas).toEqual([
      { usuarioId: "u1", usuarioNome: "Ana", usuarioEmail: "ana@ufv.br", localizacao: noLaboratorio },
    ]);
  });

  it("recusa fora do raio, informando distância e precisão, sem gravar", async () => {
    const { servico, entradas } = montar();
    const erro = await servico.fazerCheckIn(ana, longe).catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ForaDoRaioError);
    expect((erro as ForaDoRaioError).distancia).toBeGreaterThan(1000);
    expect((erro as ForaDoRaioError).precisao).toBe(15);
    expect(entradas).toHaveLength(0);
  });

  it("recusa check-in duplicado, mesmo que o ativo tenha vindo do Android", async () => {
    const { servico, entradas } = montar({ presencaAtiva: ativa });
    await expect(servico.fazerCheckIn(ana, noLaboratorio)).rejects.toBeInstanceOf(CheckInAtivoError);
    expect(entradas).toHaveLength(0);
  });
});

describe("PresencaService.fazerCheckOut (checklist obrigatório)", () => {
  it("registra a saída com o checklist completo da lista em vigor", async () => {
    const { servico, saidas } = montar({ presencaAtiva: ativa });
    await servico.fazerCheckOut("u1", [
      { item: "Bancada", feito: true },
      { item: "Vidraria", feito: true },
    ]);
    expect(saidas).toEqual([
      {
        id: "p1",
        checklist: [
          { item: "Bancada", feito: true },
          { item: "Vidraria", feito: true },
        ],
      },
    ]);
  });

  it("recusa checklist com item desmarcado", async () => {
    const { servico, saidas } = montar({ presencaAtiva: ativa });
    await expect(
      servico.fazerCheckOut("u1", [
        { item: "Bancada", feito: true },
        { item: "Vidraria", feito: false },
      ]),
    ).rejects.toBeInstanceOf(ChecklistIncompletoError);
    expect(saidas).toHaveLength(0);
  });

  it("recusa quando o Coordenador acrescentou um item que a pessoa não viu", async () => {
    const { servico, saidas } = montar({
      presencaAtiva: ativa,
      itens: ["Bancada", "Vidraria", "Capela desligada"],
    });
    await expect(
      servico.fazerCheckOut("u1", [
        { item: "Bancada", feito: true },
        { item: "Vidraria", feito: true },
      ]),
    ).rejects.toBeInstanceOf(ChecklistIncompletoError);
    expect(saidas).toHaveLength(0);
  });

  it("ignora itens enviados que não estão na lista em vigor", async () => {
    const { servico, saidas } = montar({ presencaAtiva: ativa, itens: ["Bancada"] });
    await servico.fazerCheckOut("u1", [
      { item: "Bancada", feito: true },
      { item: "Item inventado", feito: true },
    ]);
    expect(saidas[0]?.checklist).toEqual([{ item: "Bancada", feito: true }]);
  });

  it("recusa check-out sem check-in ativo", async () => {
    const { servico } = montar();
    await expect(
      servico.fazerCheckOut("u1", [
        { item: "Bancada", feito: true },
        { item: "Vidraria", feito: true },
      ]),
    ).rejects.toBeInstanceOf(NenhumCheckInAtivoError);
  });
});
