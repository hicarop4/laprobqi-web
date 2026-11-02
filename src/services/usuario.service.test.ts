import { describe, expect, it, vi } from "vitest";

import { UsuarioService } from "./usuario.service";
import { NivelAcesso, StatusCadastro, type Usuario } from "@/models/usuario";
import { EmailJaCadastradoError, type ContaRepository } from "@/repositories/conta.repository";
import type { UsuarioRepository } from "@/repositories/usuario.repository";

function montar({
  perfilFalha = false,
  emailFalha = false,
  emailEmUso = false,
  convitesCancelados = {},
}: {
  perfilFalha?: boolean;
  emailFalha?: boolean;
  emailEmUso?: boolean;
  /** E-mail → UID da conta de um convite cancelado. */
  convitesCancelados?: Record<string, string>;
} = {}) {
  const perfis: Usuario[] = [];
  const cancelados: Usuario[] = [];
  const reativados: Usuario[] = [];
  const desfazer = vi.fn(async () => {});
  const liberar = vi.fn(async () => {});

  const usuarios: UsuarioRepository = {
    obterUsuario: async () => null,
    buscarPorEmail: async () => null,
    criarPerfil: async (u) => {
      if (perfilFalha) throw new Error("permission-denied");
      perfis.push(u);
    },
    escutarUsuarios: () => () => {},
    atualizarIdioma: async () => {},
    registrarPrimeiroAcesso: async () => {},
    cancelarConvite: async (u) => {
      cancelados.push(u);
    },
    obterContaDeConviteCancelado: async (email) => convitesCancelados[email] ?? null,
    reativarConvite: async (u) => {
      reativados.push(u);
    },
  };
  const contas: ContaRepository = {
    criarConta: async () => {
      if (emailEmUso) throw new EmailJaCadastradoError();
      return { uid: "uid-novo", desfazer, liberar };
    },
    enviarDefinicaoSenha: vi.fn(async () => {
      if (emailFalha) throw new Error("network");
    }),
  };

  return {
    servico: new UsuarioService(usuarios, contas),
    perfis,
    cancelados,
    reativados,
    contas,
    desfazer,
    liberar,
  };
}

const membro = { nome: "  Ana Souza ", email: " Ana@UFV.br ", nivelAcesso: NivelAcesso.ALUNO };

describe("UsuarioService.cadastrarMembro (RF-01, RF-02)", () => {
  it("cria conta e perfil já aprovado, normalizando nome e e-mail", async () => {
    const { servico, perfis, contas, liberar } = montar();
    const { usuario, emailEnviado } = await servico.cadastrarMembro(membro, "coord-1");

    expect(usuario).toMatchObject({
      id: "uid-novo",
      nome: "Ana Souza",
      email: "ana@ufv.br",
      nivelAcesso: NivelAcesso.ALUNO,
      status: StatusCadastro.APROVADO,
    });
    expect(perfis).toHaveLength(1);
    expect(contas.enviarDefinicaoSenha).toHaveBeenCalledWith("ana@ufv.br");
    expect(emailEnviado).toBe(true);
    expect(liberar).toHaveBeenCalledOnce();
  });

  it("apaga a conta se o perfil não puder ser gravado", async () => {
    const { servico, desfazer, liberar, contas } = montar({ perfilFalha: true });
    await expect(servico.cadastrarMembro(membro, "coord-1")).rejects.toThrow("permission-denied");
    expect(desfazer).toHaveBeenCalledOnce();
    expect(liberar).toHaveBeenCalledOnce();
    expect(contas.enviarDefinicaoSenha).not.toHaveBeenCalled();
  });

  it("mantém a conta quando só o e-mail falha, e avisa", async () => {
    const { servico, perfis, desfazer } = montar({ emailFalha: true });
    const { emailEnviado } = await servico.cadastrarMembro(membro, "coord-1");
    expect(emailEnviado).toBe(false);
    expect(perfis).toHaveLength(1);
    expect(desfazer).not.toHaveBeenCalled();
  });

  it("propaga e-mail já cadastrado sem gravar perfil", async () => {
    const { servico, perfis } = montar({ emailEmUso: true });
    await expect(servico.cadastrarMembro(membro, "coord-1")).rejects.toBeInstanceOf(
      EmailJaCadastradoError,
    );
    expect(perfis).toHaveLength(0);
  });

  it("recusa nome em branco e e-mail inválido antes de criar a conta", async () => {
    const { servico, perfis } = montar();
    await expect(servico.cadastrarMembro({ ...membro, nome: "  " }, "c")).rejects.toThrow();
    await expect(servico.cadastrarMembro({ ...membro, email: "ana" }, "c")).rejects.toThrow();
    expect(perfis).toHaveLength(0);
  });
});

describe("UsuarioService — cancelar cadastro não aceito", () => {
  const convidado: Usuario = {
    id: "uid-convidado",
    nome: "Ana Souza",
    email: "ana@ufv.br",
    nivelAcesso: NivelAcesso.ALUNO,
    status: StatusCadastro.APROVADO,
    criadoPorId: "coord-1",
  };

  it("cancela quem foi cadastrado pela web e ainda não entrou", async () => {
    const { servico, cancelados } = montar();
    await servico.cancelarConvite(convidado, "coord-1");
    expect(cancelados).toEqual([convidado]);
  });

  it("recusa cancelar quem já entrou ou veio do Android", async () => {
    const { servico, cancelados } = montar();
    await expect(
      servico.cancelarConvite({ ...convidado, primeiroAcessoEm: new Date() }, "coord-1"),
    ).rejects.toThrow();
    const { criadoPorId: _, ...doAndroid } = convidado;
    await expect(servico.cancelarConvite(doAndroid, "coord-1")).rejects.toThrow();
    expect(cancelados).toHaveLength(0);
  });

  it("recadastra um e-mail cancelado sobre a conta que já existe", async () => {
    const { servico, perfis, reativados, contas } = montar({
      emailEmUso: true,
      convitesCancelados: { "ana@ufv.br": "uid-convidado" },
    });
    const { usuario, emailEnviado } = await servico.cadastrarMembro(membro, "coord-2");

    expect(usuario).toMatchObject({ id: "uid-convidado", email: "ana@ufv.br" });
    expect(reativados).toEqual([usuario]);
    expect(perfis).toHaveLength(0);
    expect(contas.enviarDefinicaoSenha).toHaveBeenCalledWith("ana@ufv.br");
    expect(emailEnviado).toBe(true);
  });
});
