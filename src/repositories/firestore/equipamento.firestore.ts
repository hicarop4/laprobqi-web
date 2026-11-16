import {
  Timestamp,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Firestore,
  type DocumentData,
} from "firebase/firestore";
import { escutarConfirmado } from "@/repositories/firestore/escuta";

import { FirebaseNaoConfiguradoError, db, firebaseConfigurado } from "@/lib/firebase";
import { COLECOES } from "@/lib/collections";
import { StatusEquipamento, type DadosEquipamento, type Equipamento } from "@/models/equipamento";
import type { EquipamentoRepository } from "@/repositories/equipamento.repository";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/**
 * CAMADA DE ACESSO A DADOS — implementação Firestore do
 * {@link EquipamentoRepository}. É a única classe que conhece a API do
 * Firestore para equipamentos; toda a tradução entre documentos do banco e a
 * entidade de domínio acontece aqui.
 */
export class EquipamentoRepositoryFirestore implements EquipamentoRepository {
  private readonly colecaoEquipamentos;

  constructor(firestore: Firestore = db) {
    this.colecaoEquipamentos = collection(firestore, COLECOES.EQUIPAMENTOS);
  }

  /**
   * Referência da coleção, validando antes que as credenciais do Firebase
   * existam (RNF-04). Sem essa checagem o SDK falharia com um erro genérico de
   * rede; aqui a causa real chega à interface em uma mensagem legível.
   */
  private get colecao() {
    if (!firebaseConfigurado()) throw new FirebaseNaoConfiguradoError();
    return this.colecaoEquipamentos;
  }

  /** Converte um documento do Firestore na entidade de domínio. */
  private mapear(id: string, dados: DocumentData): Equipamento {
    // dataCriacao pode ser Timestamp (Android) ou string (web legado)
    let dataCriacao: string | undefined;
    const dc = dados["dataCriacao"];
    if (dc instanceof Timestamp) {
      dataCriacao = dc.toDate().toISOString();
    } else if (typeof dc === "string") {
      dataCriacao = dc;
    }
    const status = Object.values(StatusEquipamento).includes(dados["status"])
      ? (dados["status"] as StatusEquipamento)
      : StatusEquipamento.DISPONIVEL;
    return {
      id,
      nome: dados["nome"] ?? "",
      descricao: dados["descricao"] ?? "",
      status,
      emManutencao: Boolean(dados["emManutencao"]),
      ...(typeof dados["linkPop"] === "string" &&
        dados["linkPop"] && { linkPop: dados["linkPop"] }),
      ...(typeof dados["usoAtualId"] === "string" && { usoAtualId: dados["usoAtualId"] }),
      dataCriacao,
    };
  }

  async criarEquipamento(dados: DadosEquipamento): Promise<Equipamento> {
    const ref = doc(this.colecao);
    const equipamento: Equipamento = {
      id: ref.id,
      nome: dados.nome,
      descricao: dados.descricao,
      status: StatusEquipamento.DISPONIVEL,
      emManutencao: false,
      ...(dados.linkPop && { linkPop: dados.linkPop }),
    };
    await setDoc(ref, {
      id: ref.id,
      nome: equipamento.nome,
      descricao: equipamento.descricao,
      status: equipamento.status,
      emManutencao: false,
      ...(dados.linkPop && { linkPop: dados.linkPop }),
      // Timestamp, como o Android grava (docs/FIREBASE.md, seção 5).
      dataCriacao: serverTimestamp(),
    });
    return equipamento;
  }

  async obterEquipamento(id: string): Promise<Equipamento | null> {
    const snap = await getDoc(doc(this.colecao, id));
    return snap.exists() ? this.mapear(snap.id, snap.data()) : null;
  }

  async atualizarDados(id: string, dados: DadosEquipamento): Promise<void> {
    // Só os campos editáveis: regravar `dataCriacao` ou `status` aqui trocaria
    // o tipo gravado pelo Android ou desfaria um uso em andamento.
    await updateDoc(doc(this.colecao, id), {
      nome: dados.nome,
      descricao: dados.descricao,
      linkPop: dados.linkPop ? dados.linkPop : deleteField(),
    });
  }

  async excluirEquipamento(id: string): Promise<void> {
    await deleteDoc(doc(this.colecao, id));
  }

  async bloquearParaManutencao(id: string, bloquear: boolean): Promise<void> {
    await updateDoc(doc(this.colecao, id), { emManutencao: bloquear });
  }

  escutarTodosEquipamentos(
    aoReceber: AoReceber<Equipamento[]>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta {
    return escutarConfirmado(
      query(this.colecao, orderBy("nome")),
      // O Firestore ordena por código Unicode e põe "Ácido" depois de "Zinco";
      // a ordem final é a alfabética do português.
      (snap) =>
        aoReceber(
          snap.docs
            .map((d) => this.mapear(d.id, d.data()))
            .sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR", { sensitivity: "base" })),
        ),
      aoFalhar,
    );
  }

  escutarEquipamento(
    id: string,
    aoReceber: AoReceber<Equipamento | null>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta {
    return escutarConfirmado(
      doc(this.colecao, id),
      (snap) => aoReceber(snap.exists() ? this.mapear(snap.id, snap.data()) : null),
      aoFalhar,
    );
  }
}
