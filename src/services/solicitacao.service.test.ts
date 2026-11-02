import { describe, expect, it } from "vitest";

import { MotivoObrigatorioError, SolicitacaoService } from "./solicitacao.service";
import { NivelAcesso, type Usuario } from "@/models/usuario";
import { StatusSolicitacao, lerEpoch, type SolicitacaoCoordenador } from "@/models/solicitacao";
import type { SolicitacaoRepository } from "@/repositories/solicitacao.repository";

const solicitacao: SolicitacaoCoordenador = {
  id: "s1",
  nome: "Ana",
  email: "Ana@UFV.br",
  status: StatusSolicitacao.PENDENTE,
};
const decisor = { id: "c1", nome: "Coordenadora" };

/** Repositórios em memória (RNF-08). */
function montar(usuario: Usuario | null) {
  const aprovadas: { id: string; promovido: string | null }[] = [];
  const rejeitadas: { id: string; motivo: string }[] = [];
  const repo: SolicitacaoRepository = {
    escutarPendentes: () => () => {},
    async aprovar(id, _decisor, promovido) {
      aprovadas.push({ id, promovido });
    },
    async rejeitar(id, _decisor, motivo) {
      rejeitadas.push({ id, motivo });
    },
  };
  const service = new SolicitacaoService(repo, { buscarPorEmail: async () => usuario });
  return { service, aprovadas, rejeitadas };
}

const aluno: Usuario = { id: "u1", nome: "Ana", email: "ana@ufv.br", nivelAcesso: NivelAcesso.ALUNO };

describe("SolicitacaoService.aprovar (RF-15)", () => {
  it("promove a Coordenador quem já tem conta de Aluno", async () => {
    const { service, aprovadas } = montar(aluno);
    expect(await service.aprovar(solicitacao, decisor)).toBe("promovido");
    expect(aprovadas).toEqual([{ id: "s1", promovido: "u1" }]);
  });

  it("não mexe no perfil de quem já é Coordenador", async () => {
    const { service, aprovadas } = montar({ ...aluno, nivelAcesso: NivelAcesso.COORDENADOR });
    expect(await service.aprovar(solicitacao, decisor)).toBe("ja-coordenador");
    expect(aprovadas).toEqual([{ id: "s1", promovido: null }]);
  });

  it("aprova mesmo sem conta, para o cadastro ser feito depois", async () => {
    const { service, aprovadas } = montar(null);
    expect(await service.aprovar(solicitacao, decisor)).toBe("sem-conta");
    expect(aprovadas).toEqual([{ id: "s1", promovido: null }]);
  });
});

describe("SolicitacaoService.rejeitar (RF-15)", () => {
  it("exige o motivo (fluxo 4a)", async () => {
    const { service, rejeitadas } = montar(null);
    await expect(service.rejeitar(solicitacao, decisor, "  ")).rejects.toBeInstanceOf(
      MotivoObrigatorioError,
    );
    expect(rejeitadas).toHaveLength(0);
  });

  it("grava o motivo sem espaços nas pontas", async () => {
    const { service, rejeitadas } = montar(null);
    await service.rejeitar(solicitacao, decisor, " Não faz parte da equipe. ");
    expect(rejeitadas).toEqual([{ id: "s1", motivo: "Não faz parte da equipe." }]);
  });
});

describe("lerEpoch", () => {
  it("lê o epoch em ms gravado como string pelo Android", () => {
    expect(lerEpoch("1760000000000")?.toISOString()).toBe("2025-10-09T08:53:20.000Z");
    expect(lerEpoch(1760000000000)?.getTime()).toBe(1760000000000);
  });

  it("ignora o que não é epoch", () => {
    expect(lerEpoch("09/10/2025")).toBeUndefined();
    expect(lerEpoch(undefined)).toBeUndefined();
  });
});
