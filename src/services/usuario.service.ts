import { repositorios } from "@/repositories";
import type { Idioma } from "@/i18n/idiomas";
import type { UsuarioRepository } from "@/repositories/usuario.repository";

/**
 * CAMADA DE LÓGICA DE NEGÓCIO de usuários. Por ora cobre as preferências da
 * tela de Configurações (RF-17); o cadastro de alunos pelo Coordenador entra
 * na Fase 1.
 */
export class UsuarioService {
  constructor(private readonly repo: UsuarioRepository = repositorios.usuarios) {}

  /** Salva o idioma preferido no perfil, para valer em outros dispositivos. */
  definirIdioma(usuarioId: string, idioma: Idioma): Promise<void> {
    return this.repo.atualizarIdioma(usuarioId, idioma);
  }
}

export const usuarioService = new UsuarioService();
