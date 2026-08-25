import {
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  type Unsubscribe,
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

import { db, obterAuth } from "@/lib/firebase";
import { COLECOES } from "@/lib/collections";
import { NivelAcesso, type Usuario } from "@/models/usuario";

/**
 * Autentica com Firebase Auth e busca o perfil no Firestore (RF-01).
 * Espelha o fluxo de `UsuarioRepositoryFirebase.autenticar` do Android.
 */
export async function login(email: string, senha: string): Promise<Usuario> {
  const cred = await signInWithEmailAndPassword(obterAuth(), email, senha);
  const snap = await getDoc(doc(db, COLECOES.USUARIOS, cred.user.uid));
  if (!snap.exists()) throw new Error("Dados do usuário não encontrados no sistema.");
  const dados = snap.data();
  return {
    id: cred.user.uid,
    nome: dados["nome"] ?? "",
    email: dados["email"] ?? email,
    nivelAcesso: (dados["nivelAcesso"] as NivelAcesso) ?? NivelAcesso.ALUNO,
  };
}

/** Encerra a sessão no Firebase Auth. */
export async function logout(): Promise<void> {
  await signOut(obterAuth());
}

/** Envia e-mail de redefinição de senha via Firebase Auth (RF-01). */
export async function resetarSenha(email: string): Promise<void> {
  await sendPasswordResetEmail(obterAuth(), email);
}

/**
 * Escuta mudanças de estado de autenticação e devolve o perfil completo
 * (Firebase Auth + Firestore). Retorna a função de cancelamento (unsubscribe).
 * Usado pelo AuthProvider para manter o store Zustand sincronizado.
 */
export function escutarMudancaAuth(
  callback: (usuario: Usuario | null) => void,
): Unsubscribe {
  return onAuthStateChanged(obterAuth(), async (firebaseUser) => {
    if (!firebaseUser) {
      callback(null);
      return;
    }
    try {
      const snap = await getDoc(doc(db, COLECOES.USUARIOS, firebaseUser.uid));
      if (!snap.exists()) {
        callback(null);
        return;
      }
      const dados = snap.data();
      callback({
        id: firebaseUser.uid,
        nome: dados["nome"] ?? "",
        email: firebaseUser.email ?? "",
        nivelAcesso: (dados["nivelAcesso"] as NivelAcesso) ?? NivelAcesso.ALUNO,
      });
    } catch {
      callback(null);
    }
  });
}
