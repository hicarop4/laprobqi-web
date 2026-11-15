import {
  deleteUser,
  getAdditionalUserInfo,
  isSignInWithEmailLink,
  onIdTokenChanged,
  sendSignInLinkToEmail,
  signInWithEmailAndPassword,
  signInWithEmailLink,
  signOut,
  updatePassword,
  type Unsubscribe,
  type User,
} from "firebase/auth";
import { FirebaseError } from "firebase/app";

import { obterAuth } from "@/lib/firebase";
import { configuracaoLinkSenha } from "@/lib/link-senha";
import { apagarCookieSessao, gravarCookieSessao, sessaoAceitaPeloServidor } from "@/lib/sessao";
import { repositorios } from "@/repositories";
import { aguardaPrimeiroAcesso, type Usuario } from "@/models/usuario";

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
 * Regrava o cookie lido pelo middleware (RNF-02) com o token do usuário.
 * Sem `forcar`, o SDK devolve o token em cache ou um renovado, se o dele já
 * venceu pelo relógio do computador.
 */
async function renovarSessao(firebaseUser: User, forcar = false): Promise<void> {
  gravarCookieSessao(await firebaseUser.getIdToken(forcar));
}

/**
 * Garante que o servidor aceita a sessão antes de a interface navegar para
 * uma rota protegida. Regrava o cookie e pergunta ao servidor; se ele recusar,
 * tenta uma vez com um token novo, que resolve o token vencido e o relógio do
 * computador atrasado.
 *
 * Devolve `false` quando nem assim o servidor aceita — sinal de problema no
 * ambiente (relógio adiantado demais, servidor sem acesso às chaves do Google).
 * Quem chama mostra o erro em vez de redirecionar, o que evitaria o loop
 * login → página → login.
 */
export async function confirmarSessao(): Promise<boolean> {
  const firebaseUser = obterAuth().currentUser;
  if (!firebaseUser) return false;
  try {
    await renovarSessao(firebaseUser);
    if (await sessaoAceitaPeloServidor()) return true;
    await renovarSessao(firebaseUser, true);
    return await sessaoAceitaPeloServidor();
  } catch {
    return false;
  }
}

/**
 * Autentica com Firebase Auth e busca o perfil no Firestore (RF-01).
 * Espelha o fluxo de `UsuarioRepositoryFirebase.autenticar` do Android.
 *
 * Não grava o cookie: isso é feito por {@link confirmarSessao}, que a tela de
 * login chama antes de navegar.
 */
export async function login(email: string, senha: string): Promise<Usuario> {
  const auth = obterAuth();
  const cred = await signInWithEmailAndPassword(auth, email, senha);
  const usuario = await repositorios.usuarios.obterUsuario(cred.user.uid);
  if (!usuario) {
    await signOut(auth);
    throw new PerfilNaoEncontradoError();
  }
  return { ...usuario, email: cred.user.email ?? usuario.email };
}

/** Encerra a sessão no Firebase Auth e no servidor. */
export async function logout(): Promise<void> {
  apagarCookieSessao();
  await signOut(obterAuth());
}

/**
 * "Esqueci minha senha" (RF-01): manda o link de acesso que abre a tela de
 * definir senha do sistema (ver `lib/link-senha.ts`), no idioma em que a
 * pessoa está usando o sistema. Sem `languageCode`, o Firebase usa o idioma
 * padrão do modelo.
 */
export async function resetarSenha(email: string, idioma: string): Promise<void> {
  const auth = obterAuth();
  auth.languageCode = idioma;
  await sendSignInLinkToEmail(auth, email, configuracaoLinkSenha(window.location.origin));
}

/** Verdadeiro se o endereço é um link de acesso do Firebase ainda por usar. */
export function ehLinkDeAcesso(endereco: string): boolean {
  return isSignInWithEmailLink(obterAuth(), endereco);
}

/**
 * Link de acesso que não serve: vencido (vale 1 h), já usado, ou o e-mail
 * digitado não é o mesmo para o qual o link foi enviado.
 */
export class LinkSenhaInvalidoError extends Error {
  constructor(readonly motivo: "expirado" | "invalido" | "email-diferente") {
    super(`Link de acesso recusado: ${motivo}.`);
    this.name = "LinkSenhaInvalidoError";
  }
}

function traduzirErroLink(e: unknown): unknown {
  if (e instanceof FirebaseError) {
    // `requires-recent-login`: a entrada pelo link ficou velha demais para o
    // Firebase aceitar a troca de senha — para a pessoa, é um link vencido.
    if (e.code === "auth/expired-action-code" || e.code === "auth/requires-recent-login") {
      return new LinkSenhaInvalidoError("expirado");
    }
    if (e.code === "auth/invalid-email") return new LinkSenhaInvalidoError("email-diferente");
    if (e.code === "auth/invalid-action-code") return new LinkSenhaInvalidoError("invalido");
  }
  return e;
}

/**
 * Entra pelo link de acesso e grava a senha escolhida. A pessoa digita o
 * e-mail de novo, como o Firebase recomenda: o link só vale junto com o
 * e-mail para o qual foi enviado, e assim o e-mail não precisa ir no endereço.
 *
 * Um link pedido para um e-mail sem conta faria o Firebase criar a conta ao
 * entrar. Sem perfil no LaProBqi ela não serve para nada, então é apagada na
 * hora e a pessoa recebe o mesmo erro do login.
 *
 * O link é de uso único. Se a gravação da senha falhar depois de entrar (rede,
 * senha recusada), a pessoa já está na conta: uma nova tentativa só grava a
 * senha, sem usar o link de novo — senão ela veria "link inválido".
 *
 * @throws {LinkSenhaInvalidoError}
 * @throws {PerfilNaoEncontradoError}
 */
export async function definirSenhaPeloLink(
  email: string,
  endereco: string,
  senha: string,
): Promise<void> {
  const auth = obterAuth();
  const emailDigitado = email.trim();
  let usuario = auth.currentUser;
  if (!usuario || usuario.email?.toLowerCase() !== emailDigitado.toLowerCase()) {
    let cred;
    try {
      cred = await signInWithEmailLink(auth, emailDigitado, endereco);
    } catch (e) {
      throw traduzirErroLink(e);
    }
    const perfil = await repositorios.usuarios.obterUsuario(cred.user.uid);
    if (!perfil) {
      if (getAdditionalUserInfo(cred)?.isNewUser) await deleteUser(cred.user).catch(() => {});
      await signOut(auth);
      throw new PerfilNaoEncontradoError();
    }
    usuario = cred.user;
  }
  // Recém-autenticado pelo link, o Firebase aceita a troca de senha sem
  // pedir a senha antiga — que o membro novo nem conhece.
  try {
    await updatePassword(usuario, senha);
  } catch (e) {
    throw traduzirErroLink(e);
  }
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
 *
 * Invariante: sem usuário na interface, não há cookie de sessão. Se os dois
 * divergissem, o middleware e a tela de login passariam a pessoa um para o
 * outro sem fim.
 */
export function escutarMudancaAuth(
  callback: (usuario: Usuario | null) => void,
): Unsubscribe {
  const auth = obterAuth();
  let uidCarregado: string | null = null;

  return onIdTokenChanged(auth, async (firebaseUser) => {
    if (!firebaseUser) {
      uidCarregado = null;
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
      if (aguardaPrimeiroAcesso(usuario)) {
        // Primeira entrada de um membro convidado: o convite deixa de poder
        // ser cancelado. Sem esperar — se falhar, tenta de novo na próxima carga.
        repositorios.usuarios.registrarPrimeiroAcesso(firebaseUser.uid).catch(() => {});
      }
      await renovarSessao(firebaseUser);
      uidCarregado = firebaseUser.uid;
      callback({ ...usuario, email: firebaseUser.email ?? usuario.email });
    } catch {
      // Falha ao reler o perfil na renovação horária (rede instável): o usuário
      // já carregado continua valendo, e o cookie recebe o token novo mesmo assim.
      if (uidCarregado === firebaseUser.uid) {
        await renovarSessao(firebaseUser).catch(() => {});
        return;
      }
      // Falha na primeira carga: não há perfil para mostrar, então também não
      // pode haver cookie (ver a invariante acima).
      uidCarregado = null;
      apagarCookieSessao();
      callback(null);
    }
  });
}
