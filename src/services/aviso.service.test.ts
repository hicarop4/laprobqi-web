import { describe, expect, it } from "vitest";

import { AvisoInvalidoError, AvisoService, SemPermissaoAvisoError } from "./aviso.service";
import { LIMITE_TITULO, ordenarAvisos, type Aviso } from "@/models/aviso";
import { NivelAcesso, type Usuario } from "@/models/usuario";
import type { AvisoRepository } from "@/repositories/aviso.repository";

const coord: Usuario = { id: "c1", nome: "Carla", email: "c@ufv.br", nivelAcesso: NivelAcesso.COORDENADOR };
const aluno: Usuario = { id: "a1", nome: "Ana", email: "a@ufv.br", nivelAcesso: NivelAcesso.ALUNO };

function aviso(parcial: Partial<Aviso>): Aviso {
  return {
    id: "x",
    titulo: "T",
    conteudo: "C",
    autorId: "c1",
    autorNome: "Carla",
    criadoEm: new Date("2026-11-01T12:00:00Z"),
    fixado: false,
    ...parcial,
  };
}

/** Repositório em memória que só anota as chamadas (RNF-07). */
function montar() {
  const chamadas: unknown[][] = [];
  const anotar =
    (nome: string) =>
    async (...args: unknown[]) => {
      chamadas.push([nome, ...args]);
      return "novo-id";
    };
  const repo = {
    escutar: () => () => {},
    publicar: anotar("publicar"),
    editar: anotar("editar"),
    excluir: anotar("excluir"),
  } as unknown as AvisoRepository;
  return { service: new AvisoService(repo), chamadas };
}

describe("AvisoService — publicação", () => {
  it("o Coordenador publica com título e texto sem espaços nas pontas", async () => {
    const { service, chamadas } = montar();
    await service.publicar(coord, { titulo: "  Reunião ", conteudo: " **sexta** ", fixado: true });
    expect(chamadas[0]).toEqual([
      "publicar",
      { titulo: "Reunião", conteudo: "**sexta**", fixado: true },
      { id: "c1", nome: "Carla" },
    ]);
  });

  it("o Aluno não publica, não edita nem apaga avisos", async () => {
    const { service, chamadas } = montar();
    const dados = { titulo: "T", conteudo: "C", fixado: false };
    await expect(service.publicar(aluno, dados)).rejects.toBeInstanceOf(SemPermissaoAvisoError);
    await expect(service.editar(aluno, "x", dados)).rejects.toBeInstanceOf(SemPermissaoAvisoError);
    await expect(service.excluir(aluno, "x")).rejects.toBeInstanceOf(SemPermissaoAvisoError);
    expect(chamadas).toHaveLength(0);
  });

  it("recusa título ou texto vazios e título longo demais", async () => {
    const { service } = montar();
    const motivo = (titulo: string, conteudo: string) =>
      service
        .publicar(coord, { titulo, conteudo, fixado: false })
        .catch((e: AvisoInvalidoError) => e.motivo);
    expect(await motivo(" ", "texto")).toBe("titulo-vazio");
    expect(await motivo("x".repeat(LIMITE_TITULO + 1), "texto")).toBe("titulo-longo");
    expect(await motivo("Título", "  ")).toBe("conteudo-vazio");
  });
});

describe("ordenarAvisos", () => {
  it("põe os fixados no topo e o resto do mais novo para o mais antigo", () => {
    const antigo = aviso({ id: "antigo", criadoEm: new Date("2026-10-01") });
    const novo = aviso({ id: "novo", criadoEm: new Date("2026-11-10") });
    const fixadoAntigo = aviso({ id: "fixado", fixado: true, criadoEm: new Date("2026-09-01") });
    expect(ordenarAvisos([antigo, novo, fixadoAntigo]).map((a) => a.id)).toEqual(["fixado", "novo", "antigo"]);
  });
});
