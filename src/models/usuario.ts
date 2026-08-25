/**
 * CAMADA DE DOMÍNIO — entidade Usuario (coleção Firestore `usuarios`).
 * Espelha o modelo `Usuario` do app Android.
 */

/** Nível de acesso do usuário (RF-02, RF-03). */
export enum NivelAcesso {
  ALUNO = "ALUNO",
  COORDENADOR = "COORDENADOR",
}

export interface Usuario {
  /** Corresponde ao UID do Firebase Authentication. */
  id: string;
  nome: string;
  email: string;
  nivelAcesso: NivelAcesso;
}

/** Verdadeiro se o usuário tem perfil Coordenador (RF-03). */
export function isCoordenador(usuario: Usuario | null): boolean {
  return usuario?.nivelAcesso === NivelAcesso.COORDENADOR;
}
