import {
  collection,
  doc,
  query,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Firestore,
} from "firebase/firestore";
import { escutarConfirmado } from "@/repositories/firestore/escuta";

import { FirebaseNaoConfiguradoError, db, firebaseConfigurado } from "@/lib/firebase";
import { COLECOES } from "@/lib/collections";
import { NivelAcesso } from "@/models/usuario";
import {
  StatusSolicitacao,
  lerEpoch,
  ordenarPorSolicitacao,
  paraEpoch,
  type Decisor,
  type SolicitacaoCoordenador,
} from "@/models/solicitacao";
import type { SolicitacaoRepository } from "@/repositories/solicitacao.repository";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/**
 * CAMADA DE ACESSO A DADOS — implementação Firestore do
 * {@link SolicitacaoRepository}.
 */
export class SolicitacaoRepositoryFirestore implements SolicitacaoRepository {
  private readonly colecaoSolicitacoes;

  constructor(private readonly firestore: Firestore = db) {
    this.colecaoSolicitacoes = collection(firestore, COLECOES.SOLICITACOES_COORDENADOR);
  }

  private get colecao() {
    if (!firebaseConfigurado()) throw new FirebaseNaoConfiguradoError();
    return this.colecaoSolicitacoes;
  }

  private mapear(id: string, dados: DocumentData): SolicitacaoCoordenador {
    const status = Object.values(StatusSolicitacao).includes(dados["status"])
      ? (dados["status"] as StatusSolicitacao)
      : StatusSolicitacao.PENDENTE;
    const dataSolicitacao = lerEpoch(dados["dataSolicitacao"]);
    const dataAprovacao = lerEpoch(dados["dataAprovacao"]);
    return {
      id,
      nome: typeof dados["nome"] === "string" ? dados["nome"] : "",
      email: typeof dados["email"] === "string" ? dados["email"] : "",
      status,
      ...(dataSolicitacao && { dataSolicitacao }),
      ...(typeof dados["coordenadorAprovadorNome"] === "string" && {
        coordenadorAprovadorNome: dados["coordenadorAprovadorNome"],
      }),
      ...(dataAprovacao && { dataAprovacao }),
      ...(typeof dados["motivoRejeicao"] === "string" && {
        motivoRejeicao: dados["motivoRejeicao"],
      }),
    };
  }

  escutarPendentes(
    aoReceber: AoReceber<SolicitacaoCoordenador[]>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta {
    return escutarConfirmado(
      query(this.colecao, where("status", "==", StatusSolicitacao.PENDENTE)),
      (snap) => aoReceber(ordenarPorSolicitacao(snap.docs.map((d) => this.mapear(d.id, d.data())))),
      aoFalhar,
    );
  }

  /** Campos da decisão, como `aprovarSolicitacao` do Android grava. */
  private decisao(status: StatusSolicitacao, decisor: Decisor) {
    return {
      status,
      coordenadorAprovadorId: decisor.id,
      coordenadorAprovadorNome: decisor.nome,
      dataAprovacao: paraEpoch(new Date()),
    };
  }

  async aprovar(id: string, decisor: Decisor, usuarioIdPromovido: string | null): Promise<void> {
    const lote = writeBatch(this.firestore);
    lote.update(doc(this.colecao, id), this.decisao(StatusSolicitacao.APROVADA, decisor));
    if (usuarioIdPromovido) {
      lote.update(doc(this.firestore, COLECOES.USUARIOS, usuarioIdPromovido), {
        nivelAcesso: NivelAcesso.COORDENADOR,
      });
    }
    await lote.commit();
  }

  async rejeitar(id: string, decisor: Decisor, motivo: string): Promise<void> {
    await updateDoc(doc(this.colecao, id), {
      ...this.decisao(StatusSolicitacao.REJEITADA, decisor),
      motivoRejeicao: motivo,
    });
  }
}
