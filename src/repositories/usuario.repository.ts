import type { Idioma } from "@/i18n/idiomas";
import type { Usuario } from "@/models/usuario";

/**
 * CAMADA DE ACESSO A DADOS — contrato do repositório de usuários (RNF-08).
 * Começa só com o que a autenticação e as configurações precisam; o cadastro
 * pelo Coordenador e as aprovações acrescentam métodos nas fases seguintes.
 */
export interface UsuarioRepository {
  /** Perfil do usuário, ou `null` se não houver documento em `usuarios/{id}`. */
  obterUsuario(id: string): Promise<Usuario | null>;

  /** Preferência de idioma da interface (RF-17). */
  atualizarIdioma(id: string, idioma: Idioma): Promise<void>;
}
