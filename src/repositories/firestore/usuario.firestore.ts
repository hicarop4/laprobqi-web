import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Firestore,
} from "firebase/firestore";
import { escutarConfirmado } from "@/repositories/firestore/escuta";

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
  private readonly colecaoConvitesCancelados;

  constructor(private readonly firestore: Firestore = db) {
    this.colecaoUsuarios = collection(firestore, COLECOES.USUARIOS);
    this.colecaoConvitesCancelados = collection(firestore, COLECOES.CONVITES_CANCELADOS);
  }

  private get colecao() {
    if (!firebaseConfigurado()) throw new FirebaseNaoConfiguradoError();
    return this.colecaoUsuarios;
  }

  /**
   * Registro de um convite cancelado. O id é o e-mail codificado, porque o
   * Firestore não aceita "/" em ids e o recadastro procura pelo e-mail.
   */
  private docConviteCancelado(email: string) {
    if (!firebaseConfigurado()) throw new FirebaseNaoConfiguradoError();
    return doc(this.colecaoConvitesCancelados, encodeURIComponent(email.trim().toLowerCase()));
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
      ...(typeof dados["criadoPorId"] === "string" && { criadoPorId: dados["criadoPorId"] }),
      ...(dados["primeiroAcessoEm"] instanceof Timestamp && {
        primeiroAcessoEm: dados["primeiroAcessoEm"].toDate(),
      }),
    };
  }

  /** Campos do perfil novo: os que o Android lê mais os aditivos da web. */
  private dadosPerfil(usuario: Usuario, criadoPorId: string) {
    return {
      id: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
      nivelAcesso: usuario.nivelAcesso,
      ...(usuario.status && { status: usuario.status }),
      dataCriacao: serverTimestamp(),
      criadoPorId,
    };
  }

  async obterUsuario(id: string): Promise<Usuario | null> {
    const snap = await getDoc(doc(this.colecao, id));
    return snap.exists() ? this.mapear(snap.id, snap.data()) : null;
  }

  async criarPerfil(usuario: Usuario, criadoPorId: string): Promise<void> {
    // `id`, `nome`, `email` e `nivelAcesso` são os campos que o Android lê;
    // `status`, `dataCriacao` e `criadoPorId` são aditivos da versão web.
    await setDoc(doc(this.colecao, usuario.id), this.dadosPerfil(usuario, criadoPorId));
  }

  async buscarPorEmail(email: string): Promise<Usuario | null> {
    const grafias = [...new Set([email.trim(), email.trim().toLowerCase()])];
    const snap = await getDocs(query(this.colecao, where("email", "in", grafias), limit(1)));
    const achado = snap.docs[0];
    return achado ? this.mapear(achado.id, achado.data()) : null;
  }

  escutarUsuarios(aoReceber: AoReceber<Usuario[]>, aoFalhar: AoFalhar): CancelarEscuta {
    // Sem `orderBy("nome")` de propósito: o Firestore omite da consulta os
    // documentos que não têm o campo ordenado, e um perfil legado sem nome
    // sumiria da lista. Ordena-se em memória.
    return escutarConfirmado(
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
    // Campo aditivo: o Android ignora `idioma` (RNF-10). As regras deixam o
    // próprio usuário alterá-lo, pois não mexe em `nivelAcesso` nem `status`.
    await updateDoc(doc(this.colecao, id), { idioma });
  }

  async registrarPrimeiroAcesso(id: string): Promise<void> {
    // As regras deixam o próprio usuário gravar este campo; o Android o ignora.
    await updateDoc(doc(this.colecao, id), { primeiroAcessoEm: serverTimestamp() });
  }

  async removerPerfil(usuario: Usuario, removidoPorId: string): Promise<void> {
    // Em lote: o perfil não some sem que o UID da conta fique guardado.
    const lote = writeBatch(this.firestore);
    lote.set(this.docConviteCancelado(usuario.email), {
      uid: usuario.id,
      email: usuario.email,
      canceladoEm: serverTimestamp(),
      // Nome do campo conferido pelas regras.
      canceladoPorId: removidoPorId,
    });
    lote.delete(doc(this.colecao, usuario.id));
    await lote.commit();
  }

  async obterContaDeConviteCancelado(email: string): Promise<string | null> {
    const snap = await getDoc(this.docConviteCancelado(email));
    const uid = snap.exists() ? snap.data()["uid"] : null;
    return typeof uid === "string" ? uid : null;
  }

  async reativarConvite(usuario: Usuario, criadoPorId: string): Promise<void> {
    const lote = writeBatch(this.firestore);
    lote.set(doc(this.colecao, usuario.id), this.dadosPerfil(usuario, criadoPorId));
    lote.delete(this.docConviteCancelado(usuario.email));
    await lote.commit();
  }
}
