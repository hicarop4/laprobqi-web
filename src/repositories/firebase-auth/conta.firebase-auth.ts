import {
  createUserWithEmailAndPassword,
  deleteUser,
  sendSignInLinkToEmail,
  signOut,
} from "firebase/auth";
import { FirebaseError } from "firebase/app";

import { obterAuth, obterAuthCadastro } from "@/lib/firebase";
import { IDIOMA_EMAIL_CONVITE, configuracaoLinkSenha } from "@/lib/link-senha";
import {
  EmailJaCadastradoError,
  type ContaCriada,
  type ContaRepository,
} from "@/repositories/conta.repository";

/**
 * Senha inicial descartável. Precisa existir porque o Firebase Auth não cria
 * conta de e-mail sem senha, mas não é mostrada a ninguém: o membro define a
 * dele pelo link do e-mail. 18 bytes aleatórios viram 24 caracteres.
 */
function senhaAleatoria(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  return btoa(String.fromCharCode(...bytes));
}

/**
 * CAMADA DE ACESSO A DADOS — implementação Firebase Auth do
 * {@link ContaRepository}. Cria as contas na instância secundária do Auth
 * (`obterAuthCadastro`), para não substituir a sessão do Coordenador.
 */
export class ContaRepositoryFirebaseAuth implements ContaRepository {
  async criarConta(email: string): Promise<ContaCriada> {
    const auth = obterAuthCadastro();
    try {
      const { user } = await createUserWithEmailAndPassword(auth, email, senhaAleatoria());
      return {
        uid: user.uid,
        // A conta nova está autenticada na instância secundária, e é isso que
        // permite apagá-la pelo próprio cliente, sem privilégio de admin.
        desfazer: () => deleteUser(user),
        liberar: () => signOut(auth),
      };
    } catch (e) {
      if (e instanceof FirebaseError && e.code === "auth/email-already-in-use") {
        throw new EmailJaCadastradoError();
      }
      throw e;
    }
  }

  async enviarDefinicaoSenha(email: string): Promise<void> {
    // Link de acesso, que abre a tela de definir senha do sistema (ver
    // `lib/link-senha.ts`), em português.
    const auth = obterAuth();
    auth.languageCode = IDIOMA_EMAIL_CONVITE;
    await sendSignInLinkToEmail(auth, email, configuracaoLinkSenha(window.location.origin));
  }
}
