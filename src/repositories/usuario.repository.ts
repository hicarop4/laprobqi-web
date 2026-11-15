import type { Idioma } from "@/i18n/idiomas";
import type { Usuario } from "@/models/usuario";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/**
 * CAMADA DE ACESSO A DADOS — contrato do repositório de usuários (RNF-07).
 * Cobre o perfil (`usuarios/{uid}`); a conta de login fica no
 * `ContaRepository`.
 */
export interface UsuarioRepository {
  /** Perfil do usuário, ou `null` se não houver documento em `usuarios/{id}`. */
  obterUsuario(id: string): Promise<Usuario | null>;

  /**
   * Grava o perfil de um membro recém-cadastrado pelo Coordenador. O id do
   * documento é o UID da conta no Firebase Auth, como no Android.
   */
  criarPerfil(usuario: Usuario, criadoPorId: string): Promise<void>;

  /**
   * Perfil com este e-mail, ou `null`. Procura também a grafia em minúsculas,
   * porque o Android grava o e-mail como foi digitado. Leitura exclusiva do
   * Coordenador.
   */
  buscarPorEmail(email: string): Promise<Usuario | null>;

  /** Todos os membros, a cada alteração (RNF-05). Leitura exclusiva do Coordenador. */
  escutarUsuarios(aoReceber: AoReceber<Usuario[]>, aoFalhar: AoFalhar): CancelarEscuta;

  /** Preferência de idioma da interface (RF-17). */
  atualizarIdioma(id: string, idioma: Idioma): Promise<void>;

  /** Marca que o membro entrou pela primeira vez, encerrando o convite. */
  registrarPrimeiroAcesso(id: string): Promise<void>;

  /**
   * Exclui o membro: apaga o perfil e guarda o UID da conta, indexado pelo
   * e-mail (coleção `convites_cancelados`). A conta do Firebase Auth continua
   * existindo, porque o SDK cliente não apaga a conta de outra pessoa; sem
   * perfil, porém, ela não entra nem na web nem no Android.
   */
  removerPerfil(usuario: Usuario, removidoPorId: string): Promise<void>;

  /** UID da conta de um membro excluído com este e-mail, ou `null`. */
  obterContaDeConviteCancelado(email: string): Promise<string | null>;

  /**
   * Recria o perfil de um membro excluído sobre a conta que já existe, e
   * descarta o registro da exclusão.
   */
  reativarConvite(usuario: Usuario, criadoPorId: string): Promise<void>;
}
