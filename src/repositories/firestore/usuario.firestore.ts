import { collection, doc, getDoc, updateDoc, type DocumentData, type Firestore } from "firebase/firestore";

import { FirebaseNaoConfiguradoError, db, firebaseConfigurado } from "@/lib/firebase";
import { COLECOES } from "@/lib/collections";
import { ehIdioma, type Idioma } from "@/i18n/idiomas";
import { NivelAcesso, StatusCadastro, type Usuario } from "@/models/usuario";
import type { UsuarioRepository } from "@/repositories/usuario.repository";

/**
 * CAMADA DE ACESSO A DADOS — implementação Firestore do
 * {@link UsuarioRepository}.
 */
export class UsuarioRepositoryFirestore implements UsuarioRepository {
  private readonly colecaoUsuarios;

  constructor(firestore: Firestore = db) {
    this.colecaoUsuarios = collection(firestore, COLECOES.USUARIOS);
  }

  private get colecao() {
    if (!firebaseConfigurado()) throw new FirebaseNaoConfiguradoError();
    return this.colecaoUsuarios;
  }

  /**
   * Converte o documento na entidade. Leitura defensiva: documentos criados
   * pelo Android não têm `status` nem `idioma`, e valores fora do enum são
   * descartados em vez de repassados à interface.
   */
  private mapear(id: string, dados: DocumentData): Usuario {
    const status = dados["status"];
    const idioma = dados["idioma"];
    return {
      id,
      nome: dados["nome"] ?? "",
      email: dados["email"] ?? "",
      nivelAcesso:
        dados["nivelAcesso"] === NivelAcesso.COORDENADOR
          ? NivelAcesso.COORDENADOR
          : NivelAcesso.ALUNO,
      ...(Object.values(StatusCadastro).includes(status) && { status }),
      ...(typeof dados["motivoRejeicao"] === "string" && {
        motivoRejeicao: dados["motivoRejeicao"],
      }),
      ...(ehIdioma(idioma) && { idioma }),
    };
  }

  async obterUsuario(id: string): Promise<Usuario | null> {
    const snap = await getDoc(doc(this.colecao, id));
    return snap.exists() ? this.mapear(snap.id, snap.data()) : null;
  }

  async atualizarIdioma(id: string, idioma: Idioma): Promise<void> {
    // Campo aditivo: o Android ignora `idioma` (RNF-11). As regras deixam o
    // próprio usuário alterá-lo, pois não mexe em `nivelAcesso` nem `status`.
    await updateDoc(doc(this.colecao, id), { idioma });
  }
}
