import { describe, expect, it } from "vitest";

import {
  NivelAcesso,
  StatusCadastro,
  aguardaPrimeiroAcesso,
  estaAprovado,
  isCoordenador,
  type Usuario,
} from "./usuario";

const aluno: Usuario = {
  id: "u1",
  nome: "Ana",
  email: "ana@ufv.br",
  nivelAcesso: NivelAcesso.ALUNO,
};

describe("estaAprovado (RF-02)", () => {
  it("trata como aprovado o cadastro legado do Android, sem status", () => {
    expect(estaAprovado(aluno)).toBe(true);
  });

  it("libera apenas o status APROVADO", () => {
    expect(estaAprovado({ ...aluno, status: StatusCadastro.APROVADO })).toBe(true);
    expect(estaAprovado({ ...aluno, status: StatusCadastro.PENDENTE })).toBe(false);
    expect(estaAprovado({ ...aluno, status: StatusCadastro.REJEITADO })).toBe(false);
  });

  it("nega quando não há usuário", () => {
    expect(estaAprovado(null)).toBe(false);
  });
});

describe("isCoordenador (RF-03)", () => {
  it("reconhece apenas o nível COORDENADOR", () => {
    expect(isCoordenador(aluno)).toBe(false);
    expect(isCoordenador({ ...aluno, nivelAcesso: NivelAcesso.COORDENADOR })).toBe(true);
    expect(isCoordenador(null)).toBe(false);
  });
});

describe("aguardaPrimeiroAcesso", () => {
  it("vale para quem foi cadastrado pela web e ainda não entrou", () => {
    expect(aguardaPrimeiroAcesso({ ...aluno, criadoPorId: "coord-1" })).toBe(true);
  });

  it("deixa de valer depois do primeiro acesso", () => {
    expect(
      aguardaPrimeiroAcesso({ ...aluno, criadoPorId: "coord-1", primeiroAcessoEm: new Date() }),
    ).toBe(false);
  });

  it("nunca vale para perfis do Android, que não têm criadoPorId", () => {
    expect(aguardaPrimeiroAcesso(aluno)).toBe(false);
  });
});
