import {
  Timestamp,
  collection,
  doc,
  orderBy,
  query,
  setDoc,
  where,
  type DocumentData,
  type Firestore,
} from "firebase/firestore";
import { escutarConfirmado } from "@/repositories/firestore/escuta";

import { FirebaseNaoConfiguradoError, db, firebaseConfigurado } from "@/lib/firebase";
import { COLECOES } from "@/lib/collections";
import { StatusLogReserva, type LogReserva } from "@/models/log-reserva";
import type { LogReservaRepository } from "@/repositories/log-reserva.repository";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

const STATUS = new Set<string>(Object.values(StatusLogReserva));

function paraData(valor: unknown): Date | undefined {
  return valor instanceof Timestamp ? valor.toDate() : undefined;
}

/**
 * CAMADA DE ACESSO A DADOS — implementação Firestore do
 * {@link LogReservaRepository}. Datas em Timestamp, como o Android grava.
 */
export class LogReservaRepositoryFirestore implements LogReservaRepository {
  private readonly colecaoLogs;

  constructor(firestore: Firestore = db) {
    this.colecaoLogs = collection(firestore, COLECOES.LOGS_RESERVAS);
  }

  private get colecao() {
    if (!firebaseConfigurado()) throw new FirebaseNaoConfiguradoError();
    return this.colecaoLogs;
  }

  async registrar(log: LogReserva): Promise<void> {
    const ref = doc(this.colecao);
    await setDoc(ref, {
      id: ref.id,
      equipamentoId: log.equipamentoId,
      equipamentoNome: log.equipamentoNome,
      usuarioId: log.usuarioId,
      usuarioNome: log.usuarioNome,
      usuarioEmail: log.usuarioEmail,
      dataHoraInicio: Timestamp.fromDate(log.dataHoraInicio),
      dataHoraFim: Timestamp.fromDate(log.dataHoraFim),
      dataHoraReserva: Timestamp.now(),
      status: log.status,
      observacao: log.observacao,
      ...(log.dataHoraCancelamento && {
        dataHoraCancelamento: Timestamp.fromDate(log.dataHoraCancelamento),
      }),
      ...(log.motivoCancelamento && { motivoCancelamento: log.motivoCancelamento }),
    });
  }

  escutarPorPeriodo(
    de: Date,
    ate: Date,
    aoReceber: AoReceber<LogReserva[]>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta {
    const consulta = query(
      this.colecao,
      where("dataHoraReserva", ">=", Timestamp.fromDate(de)),
      where("dataHoraReserva", "<", Timestamp.fromDate(ate)),
      orderBy("dataHoraReserva", "desc"),
    );
    return escutarConfirmado(
      consulta,
      (snap) => aoReceber(snap.docs.map((d) => this.mapear(d.id, d.data()))),
      aoFalhar,
    );
  }

  private mapear(id: string, d: DocumentData): LogReserva {
    const inicio = paraData(d.dataHoraInicio) ?? new Date(Number.NaN);
    return {
      id,
      equipamentoId: String(d.equipamentoId ?? ""),
      equipamentoNome: String(d.equipamentoNome ?? ""),
      usuarioId: String(d.usuarioId ?? ""),
      usuarioNome: String(d.usuarioNome ?? ""),
      usuarioEmail: String(d.usuarioEmail ?? ""),
      dataHoraInicio: inicio,
      dataHoraFim: paraData(d.dataHoraFim) ?? inicio,
      dataHoraReserva: paraData(d.dataHoraReserva),
      status: STATUS.has(d.status) ? (d.status as StatusLogReserva) : StatusLogReserva.ATIVA,
      observacao: String(d.observacao ?? ""),
      dataHoraCancelamento: paraData(d.dataHoraCancelamento),
      motivoCancelamento: d.motivoCancelamento ? String(d.motivoCancelamento) : undefined,
    };
  }
}
