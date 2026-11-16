import {
  Timestamp,
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  type DocumentData,
  type Firestore,
} from "firebase/firestore";
import { escutarConfirmado } from "@/repositories/firestore/escuta";

import { FirebaseNaoConfiguradoError, db, firebaseConfigurado } from "@/lib/firebase";
import { COLECOES } from "@/lib/collections";
import type { Aviso, DadosAviso } from "@/models/aviso";
import type { AutorAviso, AvisoRepository } from "@/repositories/aviso.repository";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

function paraData(valor: unknown): Date | undefined {
  return valor instanceof Timestamp ? valor.toDate() : undefined;
}

/**
 * CAMADA DE ACESSO A DADOS — implementação Firestore do {@link AvisoRepository}.
 * Os horários usam `serverTimestamp`, conferido pelas Security Rules; até a
 * confirmação do servidor chegar, a leitura usa uma estimativa local.
 */
export class AvisoRepositoryFirestore implements AvisoRepository {
  constructor(private readonly firestore: Firestore = db) {}

  private get colecao() {
    if (!firebaseConfigurado()) throw new FirebaseNaoConfiguradoError();
    return collection(this.firestore, COLECOES.AVISOS);
  }

  escutar(limite: number, aoReceber: AoReceber<Aviso[]>, aoFalhar: AoFalhar): CancelarEscuta {
    return escutarConfirmado(
      query(this.colecao, orderBy("criadoEm", "desc"), limit(limite)),
      (snap) =>
        aoReceber(snap.docs.map((d) => this.mapear(d.id, d.data({ serverTimestamps: "estimate" })))),
      aoFalhar,
    );
  }

  async publicar(dados: DadosAviso, autor: AutorAviso): Promise<string> {
    const ref = await addDoc(this.colecao, {
      titulo: dados.titulo,
      conteudo: dados.conteudo,
      fixado: dados.fixado,
      autorId: autor.id,
      autorNome: autor.nome,
      criadoEm: serverTimestamp(),
    });
    return ref.id;
  }

  async editar(id: string, dados: DadosAviso): Promise<void> {
    await updateDoc(doc(this.colecao, id), {
      titulo: dados.titulo,
      conteudo: dados.conteudo,
      fixado: dados.fixado,
      editadoEm: serverTimestamp(),
    });
  }

  async excluir(id: string): Promise<void> {
    await deleteDoc(doc(this.colecao, id));
  }

  private mapear(id: string, d: DocumentData): Aviso {
    return {
      id,
      titulo: String(d.titulo ?? ""),
      conteudo: String(d.conteudo ?? ""),
      autorId: String(d.autorId ?? ""),
      autorNome: String(d.autorNome ?? ""),
      criadoEm: paraData(d.criadoEm) ?? new Date(),
      editadoEm: paraData(d.editadoEm),
      fixado: d.fixado === true,
    };
  }
}
