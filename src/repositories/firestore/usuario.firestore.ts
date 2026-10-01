import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type DocumentData,
  type Firestore,
} from "firebase/firestore";

import { FirebaseNaoConfiguradoError, db, firebaseConfigurado } from "@/lib/firebase";
import { COLECOES } from "@/lib/collections";
import { ehIdioma, type Idioma } from "@/i18n/idiomas";
import { NivelAcesso, StatusCadastro, type Usuario } from "@/models/usuario";
import type { UsuarioRepository } from "@/repositories/usuario.repository";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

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

  async criarPerfil(usuario: Usuario, criadoPorId: string): Promise<void> {
    // `id`, `nome`, `email` e `nivelAcesso` são os campos que o Android lê;
    // `status`, `dataCriacao` e `criadoPorId` são aditivos da versão web.
    await setDoc(doc(this.colecao, usuario.id), {
      id: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
      nivelAcesso: usuario.nivelAcesso,
      ...(usuario.status && { status: usuario.status }),
      dataCriacao: serverTimestamp(),
      criadoPorId,
    });
  }

  escutarUsuarios(aoReceber: AoReceber<Usuario[]>, aoFalhar: AoFalhar): CancelarEscuta {
    // Sem `orderBy("nome")` de propósito: o Firestore omite da consulta os
    // documentos que não têm o campo ordenado, e um perfil legado sem nome
    // sumiria da lista. Ordena-se em memória.
    return onSnapshot(
      this.colecao,
      (snap) =>
        aoReceber(
          snap.docs
            .map((d) => this.mapear(d.id, d.data()))
            .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
        ),
      aoFalhar,
    );
  }

  async atualizarIdioma(id: string, idioma: Idioma): Promise<void> {
    // Campo aditivo: o Android ignora `idioma` (RNF-11). As regras deixam o
    // próprio usuário alterá-lo, pois não mexe em `nivelAcesso` nem `status`.
    await updateDoc(doc(this.colecao, id), { idioma });
  }
}
