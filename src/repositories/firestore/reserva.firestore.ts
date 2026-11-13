import {
  Timestamp,
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentData,
  type Firestore,
  type QuerySnapshot,
} from "firebase/firestore";

import { FirebaseNaoConfiguradoError, db, firebaseConfigurado } from "@/lib/firebase";
import { COLECOES } from "@/lib/collections";
import { dataNoLaboratorio, instanteNoLaboratorio } from "@/models/fuso-laboratorio";
import { StatusReserva, paraData, type Periodo, type Reserva } from "@/models/reserva";
import type { NovaReservaDados, ReservaRepository } from "@/repositories/reserva.repository";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/**
 * Meia-noite (de Brasília) do dia do instante — o formato de `dataReserva` que
 * o Android grava e consulta por igualdade ao procurar conflitos no mesmo dia.
 */
function inicioDoDia(instante: Date): Timestamp {
  return Timestamp.fromDate(instanteNoLaboratorio(dataNoLaboratorio(instante))!);
}

/** Campos de data derivados do período, no formato do Android (RNF-10). */
function camposDoPeriodo(periodo: Periodo) {
  return {
    dataReserva: inicioDoDia(periodo.inicio),
    // NOVO da web (RF-07): o Android não grava nem lê, e mostra só o dia inicial.
    dataFim: inicioDoDia(periodo.fim),
    // Instantes completos (data + hora), como o Android grava.
    horaInicio: Timestamp.fromDate(periodo.inicio),
    horaFim: Timestamp.fromDate(periodo.fim),
  };
}

/**
 * CAMADA DE ACESSO A DADOS — implementação Firestore do
 * {@link ReservaRepository}.
 *
 * Consultas com dois filtros de igualdade dispensam índice. As duas escutas
 * com corte por `horaFim` usam os índices compostos declarados em
 * `docs/firestore.indexes.json`.
 */
export class ReservaRepositoryFirestore implements ReservaRepository {
  private readonly colecaoReservas;

  constructor(firestore: Firestore = db) {
    this.colecaoReservas = collection(firestore, COLECOES.RESERVAS);
  }

  private get colecao() {
    if (!firebaseConfigurado()) throw new FirebaseNaoConfiguradoError();
    return this.colecaoReservas;
  }

  /**
   * Converte o documento na entidade. Reservas sem início ou fim legíveis são
   * descartadas: sem horário não há como exibir nem conferir conflito.
   */
  private mapear(id: string, dados: DocumentData): Reserva | null {
    const horaInicio = paraData(dados["horaInicio"]);
    const horaFim = paraData(dados["horaFim"]);
    if (!horaInicio || !horaFim) return null;
    const status = Object.values(StatusReserva).includes(dados["status"])
      ? (dados["status"] as StatusReserva)
      : StatusReserva.ATIVA;
    return {
      id,
      equipamentoId: dados["equipamentoId"] ?? "",
      equipamentoNome: dados["equipamentoNome"] ?? "",
      usuarioId: dados["usuarioId"] ?? "",
      usuarioNome: dados["usuarioNome"] ?? "",
      dataReserva: paraData(dados["dataReserva"]) ?? horaInicio,
      // Reserva do Android não tem `dataFim`: termina no dia do `horaFim`.
      dataFim: paraData(dados["dataFim"]) ?? horaFim,
      horaInicio,
      horaFim,
      status,
      dataCriacao: paraData(dados["dataCriacao"]),
    };
  }

  private lista(snap: QuerySnapshot<DocumentData>): Reserva[] {
    return snap.docs
      .map((d) => this.mapear(d.id, d.data()))
      .filter((r): r is Reserva => r !== null)
      .sort((a, b) => a.horaInicio.getTime() - b.horaInicio.getTime());
  }

  escutarAtivasAPartirDe(
    desde: Date,
    aoReceber: AoReceber<Reserva[]>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta {
    return onSnapshot(
      query(
        this.colecao,
        where("status", "==", StatusReserva.ATIVA),
        where("horaFim", ">=", Timestamp.fromDate(desde)),
      ),
      (snap) => aoReceber(this.lista(snap)),
      aoFalhar,
    );
  }

  escutarDoUsuarioAPartirDe(
    usuarioId: string,
    desde: Date,
    aoReceber: AoReceber<Reserva[]>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta {
    return onSnapshot(
      query(
        this.colecao,
        where("usuarioId", "==", usuarioId),
        where("horaFim", ">=", Timestamp.fromDate(desde)),
      ),
      (snap) => aoReceber(this.lista(snap)),
      aoFalhar,
    );
  }

  async buscarAtivasDoEquipamento(equipamentoId: string): Promise<Reserva[]> {
    const snap = await getDocs(
      query(
        this.colecao,
        where("equipamentoId", "==", equipamentoId),
        where("status", "==", StatusReserva.ATIVA),
      ),
    );
    return this.lista(snap);
  }

  async buscarAtivasDoUsuario(usuarioId: string): Promise<Reserva[]> {
    const snap = await getDocs(
      query(
        this.colecao,
        where("usuarioId", "==", usuarioId),
        where("status", "==", StatusReserva.ATIVA),
      ),
    );
    return this.lista(snap);
  }

  async criar(dados: NovaReservaDados): Promise<Reserva> {
    const ref = doc(this.colecao);
    await setDoc(ref, {
      id: ref.id,
      equipamentoId: dados.equipamentoId,
      equipamentoNome: dados.equipamentoNome,
      usuarioId: dados.usuarioId,
      usuarioNome: dados.usuarioNome,
      status: StatusReserva.ATIVA,
      ...camposDoPeriodo(dados.periodo),
      dataCriacao: serverTimestamp(),
    });
    return {
      id: ref.id,
      equipamentoId: dados.equipamentoId,
      equipamentoNome: dados.equipamentoNome,
      usuarioId: dados.usuarioId,
      usuarioNome: dados.usuarioNome,
      dataReserva: dados.periodo.inicio,
      dataFim: dados.periodo.fim,
      horaInicio: dados.periodo.inicio,
      horaFim: dados.periodo.fim,
      status: StatusReserva.ATIVA,
    };
  }

  async alterarPeriodo(id: string, periodo: Periodo): Promise<void> {
    await updateDoc(doc(this.colecao, id), camposDoPeriodo(periodo));
  }

  async cancelar(id: string): Promise<void> {
    await updateDoc(doc(this.colecao, id), { status: StatusReserva.CANCELADA });
  }
}
