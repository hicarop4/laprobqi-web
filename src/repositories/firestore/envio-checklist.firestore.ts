import {
  Timestamp,
  collection,
  doc,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  type DocumentData,
  type Firestore,
  type QuerySnapshot,
} from "firebase/firestore";
import { escutarConfirmado } from "@/repositories/firestore/escuta";

import { FirebaseNaoConfiguradoError, db, firebaseConfigurado } from "@/lib/firebase";
import { COLECOES } from "@/lib/collections";
import { paraData } from "@/models/reserva";
import type { EnvioChecklist, ItemChecklist } from "@/models/checklist";
import type {
  EnvioChecklistRepository,
  NovoEnvioChecklist,
} from "@/repositories/envio-checklist.repository";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/**
 * CAMADA DE ACESSO A DADOS — implementação Firestore do
 * {@link EnvioChecklistRepository}. Coleção NOVA da versão web; o Android não
 * a conhece.
 *
 * A consulta por período usa um campo só e dispensa índice. A dos envios do
 * próprio membro combina `usuarioId` com o intervalo de `enviadoEm` e usa o
 * índice composto declarado em `docs/firestore.indexes.json`.
 */
export class EnvioChecklistRepositoryFirestore implements EnvioChecklistRepository {
  private readonly colecaoEnvios;

  constructor(firestore: Firestore = db) {
    this.colecaoEnvios = collection(firestore, COLECOES.CHECKLISTS_LIMPEZA);
  }

  private get colecao() {
    if (!firebaseConfigurado()) throw new FirebaseNaoConfiguradoError();
    return this.colecaoEnvios;
  }

  private mapear(id: string, dados: DocumentData): EnvioChecklist {
    const texto = (campo: string) => (typeof dados[campo] === "string" ? dados[campo] : "");
    const itens = Array.isArray(dados["itens"]) ? dados["itens"].filter(ehItemChecklist) : [];
    return {
      id,
      usuarioId: texto("usuarioId"),
      usuarioNome: texto("usuarioNome"),
      usuarioEmail: texto("usuarioEmail"),
      itens,
      enviadoEm: paraData(dados["enviadoEm"]),
    };
  }

  /**
   * `estimate`: logo após o envio, o horário do servidor ainda não voltou; a
   * estimativa local evita mostrar o envio sem horário por um instante.
   */
  private lista(snap: QuerySnapshot<DocumentData>): EnvioChecklist[] {
    return snap.docs
      .map((d) => this.mapear(d.id, d.data({ serverTimestamps: "estimate" })))
      .sort((a, b) => (b.enviadoEm?.getTime() ?? 0) - (a.enviadoEm?.getTime() ?? 0));
  }

  async registrar(envio: NovoEnvioChecklist): Promise<void> {
    const ref = doc(this.colecao);
    await setDoc(ref, {
      id: ref.id,
      usuarioId: envio.usuarioId,
      usuarioNome: envio.usuarioNome,
      usuarioEmail: envio.usuarioEmail,
      itens: envio.itens.map(({ item, feito }) => ({ item, feito })),
      // Horário do servidor: as regras exigem que seja igual ao do pedido, então
      // ninguém registra um envio com data inventada.
      enviadoEm: serverTimestamp(),
    });
  }

  escutarDoUsuario(
    usuarioId: string,
    desde: Date,
    aoReceber: AoReceber<EnvioChecklist[]>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta {
    return escutarConfirmado(
      query(
        this.colecao,
        where("usuarioId", "==", usuarioId),
        where("enviadoEm", ">=", Timestamp.fromDate(desde)),
        orderBy("enviadoEm", "desc"),
      ),
      (snap) => aoReceber(this.lista(snap)),
      aoFalhar,
    );
  }

  escutarPorPeriodo(
    de: Date,
    ate: Date,
    aoReceber: AoReceber<EnvioChecklist[]>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta {
    return escutarConfirmado(
      query(
        this.colecao,
        where("enviadoEm", ">=", Timestamp.fromDate(de)),
        where("enviadoEm", "<", Timestamp.fromDate(ate)),
        orderBy("enviadoEm", "desc"),
      ),
      (snap) => aoReceber(this.lista(snap)),
      aoFalhar,
    );
  }
}

function ehItemChecklist(valor: unknown): valor is ItemChecklist {
  if (typeof valor !== "object" || valor === null) return false;
  const v = valor as Record<string, unknown>;
  return typeof v["item"] === "string" && typeof v["feito"] === "boolean";
}
