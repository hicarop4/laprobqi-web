import { Timestamp, collection, doc, setDoc, type Firestore } from "firebase/firestore";

import { FirebaseNaoConfiguradoError, db, firebaseConfigurado } from "@/lib/firebase";
import { COLECOES } from "@/lib/collections";
import type { LogReserva } from "@/models/log-reserva";
import type { LogReservaRepository } from "@/repositories/log-reserva.repository";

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
}
