import {
  onIdTokenChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  type Unsubscribe,
  type User,
} from "firebase/auth";

import { obterAuth } from "@/lib/firebase";
import { apagarCookieSessao, gravarCookieSessao } from "@/lib/sessao";
import { repositorios } from "@/repositories";
import type { Usuario } from "@/models/usuario";

/**
 * A conta existe no Firebase Auth, mas não há perfil em `usuarios/{uid}`. Sem
 * perfil não há nível de acesso, então o login é desfeito.
 */
export class PerfilNaoEncontradoError extends Error {
  constructor() {
    super("Dados do usuário não encontrados no sistema.");
    this.name = "PerfilNaoEncontradoError";
  }
}

/**
 * Renova o cookie lido pelo middleware (RNF-03) com o token atual do usuário.
 * `getIdTokenResult` já devolve um token renovado se o anterior expirou.
 */
async function renovarSessao(firebaseUser: User): Promise<void> {
  const { token, expirationTime } = await firebaseUser.getIdTokenResult();
  gravarCookieSessao(token, new Date(expirationTime).getTime());
}

/**
 * Autentica com Firebase Auth e busca o perfil no Firestore (RF-01).
 * Espelha o fluxo de `UsuarioRepositoryFirebase.autenticar` do Android.
 *
 * O cookie de sessão é gravado aqui, antes de devolver, para que a navegação
 * logo em seguida já passe pelo middleware.
 */
export async function login(email: string, senha: string): Promise<Usuario> {
  const auth = obterAuth();
  const cred = await signInWithEmailAndPassword(auth, email, senha);
  const usuario = await repositorios.usuarios.obterUsuario(cred.user.uid);
  if (!usuario) {
    await signOut(auth);
    throw new PerfilNaoEncontradoError();
  }
  await renovarSessao(cred.user);
  return { ...usuario, email: cred.user.email ?? usuario.email };
}

/** Encerra a sessão no Firebase Auth e no servidor. */
export async function logout(): Promise<void> {
  apagarCookieSessao();
  await signOut(obterAuth());
}

/** Envia e-mail de redefinição de senha via Firebase Auth (RF-01). */
export async function resetarSenha(email: string): Promise<void> {
  await sendPasswordResetEmail(obterAuth(), email);
}

/**
 * Escuta a sessão e devolve o perfil completo (Firebase Auth + Firestore).
 * Retorna a função de cancelamento (unsubscribe). Usado pelo AuthProvider para
 * manter o store Zustand sincronizado.
 *
 * Usa `onIdTokenChanged` em vez de `onAuthStateChanged` porque, além de login e
 * logout, ele dispara a cada renovação horária do token — momento em que o
 * cookie do middleware precisa ser regravado. De quebra, o perfil é relido, e
 * uma mudança de nível de acesso ou de aprovação chega sem novo login.
 */
export function escutarMudancaAuth(
  callback: (usuario: Usuario | null) => void,
): Unsubscribe {
  const auth = obterAuth();
  return onIdTokenChanged(auth, async (firebaseUser) => {
    if (!firebaseUser) {
      apagarCookieSessao();
      callback(null);
      return;
    }
    try {
      const usuario = await repositorios.usuarios.obterUsuario(firebaseUser.uid);
      if (!usuario) {
        // Dispara este mesmo listener com `null`, que limpa a sessão.
        await signOut(auth);
        return;
      }
      await renovarSessao(firebaseUser);
      callback({ ...usuario, email: firebaseUser.email ?? usuario.email });
    } catch {
      callback(null);
    }
  });
}
