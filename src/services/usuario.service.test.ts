import { describe, expect, it, vi } from "vitest";

import { UsuarioService } from "./usuario.service";
import { NivelAcesso, StatusCadastro, type Usuario } from "@/models/usuario";
import { EmailJaCadastradoError, type ContaRepository } from "@/repositories/conta.repository";
import type { UsuarioRepository } from "@/repositories/usuario.repository";
import { StatusReserva, type Reserva } from "@/models/reserva";

function montar({
  perfilFalha = false,
  emailFalha = false,
  emailEmUso = false,
  convitesCancelados = {},
  reservasAtivas = [],
}: {
  perfilFalha?: boolean;
  emailFalha?: boolean;
  emailEmUso?: boolean;
  /** E-mail → UID da conta de um convite cancelado. */
  convitesCancelados?: Record<string, string>;
  /** Reservas ativas do membro a excluir. */
  reservasAtivas?: Reserva[];
} = {}) {
  const reservasCanceladas: string[] = [];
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
    removerPerfil: async (u) => {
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
    servico: new UsuarioService(usuarios, contas, {
      buscarAtivasDoUsuario: async () => reservasAtivas,
      cancelar: async (id) => {
        reservasCanceladas.push(id);
      },
    }),
    reservasCanceladas,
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

describe("UsuarioService — excluir membro", () => {
  const convidado: Usuario = {
    id: "uid-convidado",
    nome: "Ana Souza",
    email: "ana@ufv.br",
    nivelAcesso: NivelAcesso.ALUNO,
    status: StatusCadastro.APROVADO,
    criadoPorId: "coord-1",
  };
  const agora = new Date("2026-11-13T12:00:00Z");
  const reserva = (id: string, inicioEmHoras: number): Reserva => {
    const inicio = new Date(agora.getTime() + inicioEmHoras * 60 * 60 * 1000);
    return {
      id,
      equipamentoId: "e1",
      equipamentoNome: "Autoclave",
      usuarioId: convidado.id,
      usuarioNome: convidado.nome,
      dataReserva: inicio,
      dataFim: inicio,
      horaInicio: inicio,
      horaFim: new Date(inicio.getTime() + 2 * 60 * 60 * 1000),
      status: StatusReserva.ATIVA,
    };
  };

  it("exclui quem ainda não entrou, quem já entrou e quem veio do Android", async () => {
    const { servico, cancelados } = montar();
    const { criadoPorId: _, ...doAndroid } = convidado;
    await servico.excluirMembro(convidado, "coord-1", agora);
    await servico.excluirMembro({ ...convidado, primeiroAcessoEm: new Date() }, "coord-1", agora);
    await servico.excluirMembro(doAndroid, "coord-1", agora);
    expect(cancelados).toHaveLength(3);
  });

  it("cancela só as reservas que ainda não começaram", async () => {
    const { servico, reservasCanceladas } = montar({
      reservasAtivas: [reserva("futura", 3), reserva("em-andamento", -1)],
    });
    await servico.excluirMembro(convidado, "coord-1", agora);
    expect(reservasCanceladas).toEqual(["futura"]);
  });

  it("não deixa o Coordenador excluir a si mesmo", async () => {
    const { servico, cancelados } = montar();
    await expect(
      servico.excluirMembro({ ...convidado, id: "coord-1" }, "coord-1", agora),
    ).rejects.toThrow();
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
