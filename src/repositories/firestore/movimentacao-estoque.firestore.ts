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
} from "firebase/firestore";
import { escutarConfirmado } from "@/repositories/firestore/escuta";

import { FirebaseNaoConfiguradoError, db, firebaseConfigurado } from "@/lib/firebase";
import { COLECOES } from "@/lib/collections";
import {
  TipoMovimentacao,
  type MovimentacaoEstoque,
  type NovaMovimentacao,
} from "@/models/movimentacao-estoque";
import type { MovimentacaoEstoqueRepository } from "@/repositories/movimentacao-estoque.repository";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

const TIPOS = new Set<string>(Object.values(TipoMovimentacao));

function numeroOuNulo(valor: unknown): number | null {
  return typeof valor === "number" && Number.isFinite(valor) ? valor : null;
}

/**
 * CAMADA DE ACESSO A DADOS — implementação Firestore do
 * {@link MovimentacaoEstoqueRepository}. O instante é o do servidor
 * (`serverTimestamp`), que as Security Rules conferem.
 */
export class MovimentacaoEstoqueRepositoryFirestore implements MovimentacaoEstoqueRepository {
  private readonly colecaoMovimentacoes;

  constructor(firestore: Firestore = db) {
    this.colecaoMovimentacoes = collection(firestore, COLECOES.MOVIMENTACOES_ESTOQUE);
  }

  private get colecao() {
    if (!firebaseConfigurado()) throw new FirebaseNaoConfiguradoError();
    return this.colecaoMovimentacoes;
  }

  async registrar(m: NovaMovimentacao): Promise<void> {
    await setDoc(doc(this.colecao), {
      produtoId: m.produtoId,
      produtoNome: m.produtoNome,
      unidade: m.unidade,
      tipo: m.tipo,
      quantidadeAnterior: m.quantidadeAnterior,
      quantidadeNova: m.quantidadeNova,
      usuarioId: m.usuarioId,
      usuarioNome: m.usuarioNome,
      dataHora: serverTimestamp(),
    });
  }

  escutarPorPeriodo(
    de: Date,
    ate: Date,
    aoReceber: AoReceber<MovimentacaoEstoque[]>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta {
    const consulta = query(
      this.colecao,
      where("dataHora", ">=", Timestamp.fromDate(de)),
      where("dataHora", "<", Timestamp.fromDate(ate)),
      orderBy("dataHora", "desc"),
    );
    return escutarConfirmado(
      consulta,
      (snap) =>
        aoReceber(
          snap.docs.map((d) =>
            // A gravação recém-feita ainda não tem o instante do servidor;
            // "estimate" usa o do navegador até a confirmação chegar.
            this.mapear(d.id, d.data({ serverTimestamps: "estimate" })),
          ),
        ),
      aoFalhar,
    );
  }

  private mapear(id: string, d: DocumentData): MovimentacaoEstoque {
    return {
      id,
      produtoId: String(d.produtoId ?? ""),
      produtoNome: String(d.produtoNome ?? ""),
      unidade: String(d.unidade ?? ""),
      tipo: TIPOS.has(d.tipo) ? (d.tipo as TipoMovimentacao) : TipoMovimentacao.AJUSTE,
      quantidadeAnterior: numeroOuNulo(d.quantidadeAnterior),
      quantidadeNova: numeroOuNulo(d.quantidadeNova),
      usuarioId: String(d.usuarioId ?? ""),
      usuarioNome: String(d.usuarioNome ?? ""),
      dataHora: d.dataHora instanceof Timestamp ? d.dataHora.toDate() : new Date(),
    };
  }
}
