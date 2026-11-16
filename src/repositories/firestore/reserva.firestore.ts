import {
  Timestamp,
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Firestore,
  type QuerySnapshot,
  type WriteBatch,
} from "firebase/firestore";
import { escutarConfirmado } from "@/repositories/firestore/escuta";

import { FirebaseNaoConfiguradoError, db, firebaseConfigurado } from "@/lib/firebase";
import { COLECOES } from "@/lib/collections";
import { dataNoLaboratorio, instanteNoLaboratorio } from "@/models/fuso-laboratorio";
import {
  StatusReserva,
  agruparReservas,
  dividirPorDia,
  paraData,
  segmentosDe,
  type Periodo,
  type Reserva,
} from "@/models/reserva";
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
    // NOVO da web: o Android não grava nem lê. Um fim exatamente à meia-noite
    // ainda é do dia anterior, por isso o "- 1 ms".
    dataFim: inicioDoDia(new Date(periodo.fim.getTime() - 1)),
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

  constructor(private readonly firestore: Firestore = db) {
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
      ...(typeof dados["grupoId"] === "string" && {
        grupoId: dados["grupoId"],
        grupoInicio: paraData(dados["grupoInicio"]),
        grupoFim: paraData(dados["grupoFim"]),
      }),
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
    return escutarConfirmado(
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
    return escutarConfirmado(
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

  /**
   * Põe no lote os documentos da reserva — um por dia do laboratório — e
   * devolve a reserva agrupada. Num dia só, o documento é igual ao que o
   * Android grava. Em vários, cada dia ganha `grupoId` (o id do primeiro) e o
   * período inteiro, que as regras conferem.
   */
  private gravarNoLote(lote: WriteBatch, dados: NovaReservaDados): Reserva {
    const dias = dividirPorDia(dados.periodo);
    const refs = dias.map(() => doc(this.colecao));
    const grupo =
      dias.length > 1
        ? { grupoId: refs[0]!.id, grupoInicio: dados.periodo.inicio, grupoFim: dados.periodo.fim }
        : null;
    const segmentos = dias.map((dia, i): Reserva => {
      const ref = refs[i]!;
      lote.set(ref, {
        id: ref.id,
        equipamentoId: dados.equipamentoId,
        equipamentoNome: dados.equipamentoNome,
        usuarioId: dados.usuarioId,
        usuarioNome: dados.usuarioNome,
        status: StatusReserva.ATIVA,
        ...camposDoPeriodo(dia),
        ...(grupo && {
          grupoId: grupo.grupoId,
          grupoInicio: Timestamp.fromDate(grupo.grupoInicio),
          grupoFim: Timestamp.fromDate(grupo.grupoFim),
        }),
        dataCriacao: serverTimestamp(),
      });
      return {
        id: ref.id,
        equipamentoId: dados.equipamentoId,
        equipamentoNome: dados.equipamentoNome,
        usuarioId: dados.usuarioId,
        usuarioNome: dados.usuarioNome,
        dataReserva: inicioDoDia(dia.inicio).toDate(),
        dataFim: inicioDoDia(new Date(dia.fim.getTime() - 1)).toDate(),
        horaInicio: dia.inicio,
        horaFim: dia.fim,
        status: StatusReserva.ATIVA,
        ...grupo,
      };
    });
    return agruparReservas(segmentos)[0]!;
  }

  /**
   * Ids dos dias ainda ativos da reserva. Numa de vários dias, consulta o
   * banco pelo `grupoId` em vez de confiar nos segmentos que a tela tinha:
   * a lista da tela pode não trazer todos os dias.
   */
  private async idsAtivos(reserva: Reserva): Promise<string[]> {
    if (!reserva.grupoId) {
      return segmentosDe(reserva)
        .filter((s) => s.status === StatusReserva.ATIVA)
        .map((s) => s.id!);
    }
    const snap = await getDocs(
      query(
        this.colecao,
        where("grupoId", "==", reserva.grupoId),
        where("status", "==", StatusReserva.ATIVA),
      ),
    );
    return snap.docs.map((d) => d.id);
  }

  async criar(dados: NovaReservaDados): Promise<Reserva> {
    const lote = writeBatch(this.firestore);
    const reserva = this.gravarNoLote(lote, dados);
    await lote.commit();
    return reserva;
  }

  async alterarPeriodo(id: string, periodo: Periodo): Promise<void> {
    await updateDoc(doc(this.colecao, id), camposDoPeriodo(periodo));
  }

  async substituir(antiga: Reserva, nova: NovaReservaDados): Promise<Reserva> {
    const ids = await this.idsAtivos(antiga);
    const lote = writeBatch(this.firestore);
    for (const id of ids) lote.update(doc(this.colecao, id), { status: StatusReserva.CANCELADA });
    const reserva = this.gravarNoLote(lote, nova);
    await lote.commit();
    return reserva;
  }

  async cancelar(id: string): Promise<void> {
    await updateDoc(doc(this.colecao, id), { status: StatusReserva.CANCELADA });
  }

  async cancelarReserva(reserva: Reserva): Promise<void> {
    const ids = await this.idsAtivos(reserva);
    if (ids.length === 0) return;
    const lote = writeBatch(this.firestore);
    for (const id of ids) lote.update(doc(this.colecao, id), { status: StatusReserva.CANCELADA });
    await lote.commit();
  }
}
