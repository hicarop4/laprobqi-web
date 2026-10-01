import { repositorios } from "@/repositories";
import type { Idioma } from "@/i18n/idiomas";
import { StatusCadastro, type NovoMembro, type Usuario } from "@/models/usuario";
import type { ContaRepository } from "@/repositories/conta.repository";
import type { UsuarioRepository } from "@/repositories/usuario.repository";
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
  ) {}

  /** Lista de membros sempre atualizada (RNF-06). */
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
   * @throws {EmailJaCadastradoError} se o e-mail já tiver conta.
   */
  async cadastrarMembro(dados: NovoMembro, coordenadorId: string): Promise<ResultadoCadastro> {
    const nome = dados.nome.trim();
    const email = dados.email.trim().toLowerCase();
    if (!nome) throw new Error("O nome é obrigatório.");
    if (!FORMATO_EMAIL.test(email)) throw new Error("E-mail inválido.");

    const conta = await this.contas.criarConta(email);
    const usuario: Usuario = {
      id: conta.uid,
      nome,
      email,
      nivelAcesso: dados.nivelAcesso,
      status: StatusCadastro.APROVADO,
    };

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

    const emailEnviado = await this.contas
      .enviarDefinicaoSenha(email)
      .then(() => true)
      .catch(() => false);

    return { usuario, emailEnviado };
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
