import { repositorios } from "@/repositories";
import type { Idioma } from "@/i18n/idiomas";
import { StatusCadastro, type NovoMembro, type Usuario } from "@/models/usuario";
import {
  EmailJaCadastradoError,
  type ContaCriada,
  type ContaRepository,
} from "@/repositories/conta.repository";
import type { UsuarioRepository } from "@/repositories/usuario.repository";
import type { ReservaRepository } from "@/repositories/reserva.repository";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/** Resultado do cadastro: a conta existe mesmo que o e-mail não tenha saído. */
export interface ResultadoCadastro {
  usuario: Usuario;
  /** `false` se o e-mail de definição de senha falhou e precisa ser reenviado. */
  emailEnviado: boolean;
}

/** Formato mínimo de e-mail; a validação definitiva é do Firebase Auth. */
const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * CAMADA DE LÓGICA DE NEGÓCIO de usuários: cadastro de membros pelo
 * Coordenador (RF-01, RF-02) e preferências da tela de Configurações (RF-17).
 */
export class UsuarioService {
  constructor(
    private readonly usuarios: UsuarioRepository = repositorios.usuarios,
    private readonly contas: ContaRepository = repositorios.contas,
    private readonly reservas: Pick<
      ReservaRepository,
      "buscarAtivasDoUsuario" | "cancelar"
    > = repositorios.reservas,
  ) {}

  /** Lista de membros sempre atualizada (RNF-05). */
  escutar = (aoReceber: AoReceber<Usuario[]>, aoFalhar: AoFalhar): CancelarEscuta =>
    this.usuarios.escutarUsuarios(aoReceber, aoFalhar);

  /**
   * Cadastra um membro (Aluno ou Coordenador). Não há autocadastro na web: só
   * o Coordenador cria contas, e elas já nascem aprovadas.
   *
   * A conta é criada sem que o Coordenador escolha senha; o membro recebe um
   * e-mail para definir a própria. Assim nenhuma senha trafega entre pessoas.
   *
   * Conta (Firebase Auth) e perfil (Firestore) são gravados em dois passos que
   * não formam uma transação. Se o perfil falhar, a conta é apagada — sem
   * isso, o e-mail ficaria preso a uma conta sem perfil, que não entra no
   * sistema e não pode ser cadastrada de novo.
   *
   * Se o e-mail for de um convite cancelado, a conta antiga é reaproveitada:
   * o perfil é recriado sobre ela e o e-mail de senha sai de novo.
   *
   * @throws {EmailJaCadastradoError} se o e-mail já tiver conta em uso.
   */
  async cadastrarMembro(dados: NovoMembro, coordenadorId: string): Promise<ResultadoCadastro> {
    const nome = dados.nome.trim();
    const email = dados.email.trim().toLowerCase();
    if (!nome) throw new Error("O nome é obrigatório.");
    if (!FORMATO_EMAIL.test(email)) throw new Error("E-mail inválido.");

    const novo = (id: string): Usuario => ({
      id,
      nome,
      email,
      nivelAcesso: dados.nivelAcesso,
      status: StatusCadastro.APROVADO,
    });

    let conta: ContaCriada;
    try {
      conta = await this.contas.criarConta(email);
    } catch (erro) {
      if (!(erro instanceof EmailJaCadastradoError)) throw erro;
      const uid = await this.usuarios.obterContaDeConviteCancelado(email);
      if (!uid) throw erro;
      const usuario = novo(uid);
      await this.usuarios.reativarConvite(usuario, coordenadorId);
      return { usuario, emailEnviado: await this.enviarDefinicaoSenha(email) };
    }

    const usuario = novo(conta.uid);

    try {
      await this.usuarios.criarPerfil(usuario, coordenadorId);
    } catch (erro) {
      await conta.desfazer().catch(() => {
        // Se nem desfazer der certo, o erro original é o que importa relatar.
      });
      throw erro;
    } finally {
      await conta.liberar().catch(() => {});
    }

    return { usuario, emailEnviado: await this.enviarDefinicaoSenha(email) };
  }

  /** Envia o e-mail de senha; `false` se falhou, para a tela avisar. */
  private enviarDefinicaoSenha(email: string): Promise<boolean> {
    return this.contas
      .enviarDefinicaoSenha(email)
      .then(() => true)
      .catch((e: unknown) => {
        // Na Vercel, o mais comum é `auth/unauthorized-continue-uri`: o
        // domínio do site não está nos domínios autorizados do Authentication.
        console.error("Falha ao enviar o e-mail de definição de senha:", e);
        return false;
      });
  }

  /**
   * Exclui um membro (Coordenador). O membro some da lista e perde o acesso,
   * na web e no Android; se for um convite ainda não aceito, o link que
   * recebeu deixa de funcionar. Reservas que ainda não começaram são
   * canceladas, para não prenderem o equipamento; o histórico (usos,
   * checklists, reservas passadas) fica. O e-mail pode ser cadastrado de novo
   * depois, sobre a mesma conta.
   *
   * @throws {Error} se o Coordenador tentar excluir a si mesmo.
   */
  async excluirMembro(
    membro: Usuario,
    coordenadorId: string,
    agora: Date = new Date(),
  ): Promise<void> {
    if (membro.id === coordenadorId) {
      throw new Error("O Coordenador não pode excluir a si mesmo.");
    }
    const ativas = await this.reservas.buscarAtivasDoUsuario(membro.id);
    const futuras = ativas.filter((r) => r.horaInicio.getTime() > agora.getTime());
    await Promise.all(futuras.map((r) => this.reservas.cancelar(r.id!)));
    await this.usuarios.removerPerfil(membro, coordenadorId);
  }

  /** Reenvia o e-mail para o membro definir a senha (perdeu o anterior, ou expirou). */
  reenviarAcesso(email: string): Promise<void> {
    return this.contas.enviarDefinicaoSenha(email);
  }

  /** Salva o idioma preferido no perfil, para valer em outros dispositivos. */
  definirIdioma(usuarioId: string, idioma: Idioma): Promise<void> {
    return this.usuarios.atualizarIdioma(usuarioId, idioma);
  }
}

export const usuarioService = new UsuarioService();
