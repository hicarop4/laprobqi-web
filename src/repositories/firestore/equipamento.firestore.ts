import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Firestore,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase/firestore";

import { FirebaseNaoConfiguradoError, db, firebaseConfigurado } from "@/lib/firebase";
import { COLECOES } from "@/lib/collections";
import { StatusEquipamento, type Equipamento } from "@/models/equipamento";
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
   * existam (RNF-05). Sem essa checagem o SDK falharia com um erro genérico de
   * rede; aqui a causa real chega à interface em uma mensagem legível.
   */
  private get colecao() {
    if (!firebaseConfigurado()) throw new FirebaseNaoConfiguradoError();
    return this.colecaoEquipamentos;
  }

  /** Converte um documento do Firestore na entidade de domínio. */
  private mapear(snap: QueryDocumentSnapshot<DocumentData>): Equipamento {
    const dados = snap.data();
    // dataCriacao pode ser Timestamp (Android) ou string (web legado)
    let dataCriacao: string | undefined;
    const dc = dados["dataCriacao"];
    if (dc instanceof Timestamp) {
      dataCriacao = dc.toDate().toISOString();
    } else if (typeof dc === "string") {
      dataCriacao = dc;
    }
    return {
      id: snap.id,
      nome: dados["nome"] ?? "",
      descricao: dados["descricao"] ?? "",
      status: (dados["status"] as StatusEquipamento) ?? StatusEquipamento.DISPONIVEL,
      emManutencao: Boolean(dados["emManutencao"]),
      linkPop: dados["linkPop"] ?? undefined,
      dataCriacao,
    };
  }

  async salvarEquipamento(equipamento: Equipamento): Promise<Equipamento> {
    const ref = equipamento.id ? doc(this.colecao, equipamento.id) : doc(this.colecao);
    const id = ref.id;
    await setDoc(
      ref,
      {
        id,
        nome: equipamento.nome,
        descricao: equipamento.descricao,
        status: equipamento.status,
        emManutencao: equipamento.emManutencao,
        ...(equipamento.linkPop !== undefined && { linkPop: equipamento.linkPop }),
        // Preserva dataCriacao existente; usa serverTimestamp para novos documentos
        dataCriacao: equipamento.dataCriacao ?? serverTimestamp(),
      },
      { merge: true },
    );
    return { ...equipamento, id, dataCriacao: equipamento.dataCriacao ?? String(Date.now()) };
  }

  async obterEquipamento(id: string): Promise<Equipamento | null> {
    const snap = await getDoc(doc(this.colecao, id));
    return snap.exists() ? this.mapear(snap as QueryDocumentSnapshot<DocumentData>) : null;
  }

  async obterTodosEquipamentos(): Promise<Equipamento[]> {
    const snap = await getDocs(query(this.colecao, orderBy("nome")));
    return snap.docs.map((d) => this.mapear(d));
  }

  async atualizarEquipamento(equipamento: Equipamento): Promise<void> {
    if (!equipamento.id) throw new Error("Equipamento sem id não pode ser atualizado.");
    const { id, dataCriacao, ...campos } = equipamento;
    await updateDoc(doc(this.colecao, id), campos);
  }

  async excluirEquipamento(id: string): Promise<void> {
    await deleteDoc(doc(this.colecao, id));
  }

  async obterEquipamentosDisponiveis(): Promise<Equipamento[]> {
    const q = query(
      this.colecao,
      where("status", "==", StatusEquipamento.DISPONIVEL),
      orderBy("nome"),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => this.mapear(d)).filter((e) => !e.emManutencao);
  }

  async buscarEquipamentosPorNome(nome: string): Promise<Equipamento[]> {
    // Firestore não suporta busca textual parcial; filtra em memória sobre
    // todos os equipamentos — escala adequada para o volume do laboratório.
    const termo = nome.trim().toLowerCase();
    const todos = await this.obterTodosEquipamentos();
    return todos.filter((e) => e.nome.toLowerCase().includes(termo));
  }

  escutarTodosEquipamentos(
    aoReceber: AoReceber<Equipamento[]>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta {
    return onSnapshot(
      query(this.colecao, orderBy("nome")),
      (snap) => aoReceber(snap.docs.map((d) => this.mapear(d))),
      aoFalhar,
    );
  }

  async atualizarStatusEquipamento(id: string, novoStatus: StatusEquipamento): Promise<void> {
    await updateDoc(doc(this.colecao, id), { status: novoStatus });
  }

  async bloquearParaManutencao(id: string, bloquear: boolean): Promise<void> {
    await updateDoc(doc(this.colecao, id), { emManutencao: bloquear });
  }
}
