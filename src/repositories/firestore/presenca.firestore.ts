import {
  collection,
  onSnapshot,
  query,
  where,
  type DocumentData,
  type Firestore,
} from "firebase/firestore";

import { FirebaseNaoConfiguradoError, db, firebaseConfigurado } from "@/lib/firebase";
import { COLECOES } from "@/lib/collections";
import { StatusPresenca, ordenarPorEntradaDesc, type PresencaLab } from "@/models/presenca";
import type { PresencaRepository } from "@/repositories/presenca.repository";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

const texto = (valor: unknown) => (typeof valor === "string" ? valor : "");

/**
 * CAMADA DE ACESSO A DADOS — implementação Firestore do
 * {@link PresencaRepository}.
 */
export class PresencaRepositoryFirestore implements PresencaRepository {
  private readonly colecaoPresencas;

  constructor(firestore: Firestore = db) {
    this.colecaoPresencas = collection(firestore, COLECOES.PRESENCAS_LAB);
  }

  private get colecao() {
    if (!firebaseConfigurado()) throw new FirebaseNaoConfiguradoError();
    return this.colecaoPresencas;
  }

  private mapear(id: string, dados: DocumentData): PresencaLab {
    return {
      id,
      usuarioId: texto(dados["usuarioId"]),
      usuarioNome: texto(dados["usuarioNome"]),
      usuarioEmail: texto(dados["usuarioEmail"]),
      dataEntrada: texto(dados["dataEntrada"]),
      horaEntrada: texto(dados["horaEntrada"]),
      dataSaida: texto(dados["dataSaida"]),
      horaSaida: texto(dados["horaSaida"]),
      status: dados["status"] === StatusPresenca.PRESENTE ? StatusPresenca.PRESENTE : StatusPresenca.SAIU,
    };
  }

  escutarPorPeriodo(
    inicio: string,
    fim: string,
    aoReceber: AoReceber<PresencaLab[]>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta {
    // Só o filtro de intervalo, sem orderBy em `horaEntrada`: o Android ordena
    // pelos dois campos, o que exige índice composto. A ordem é feita aqui.
    return onSnapshot(
      query(this.colecao, where("dataEntrada", ">=", inicio), where("dataEntrada", "<=", fim)),
      (snap) => aoReceber(ordenarPorEntradaDesc(snap.docs.map((d) => this.mapear(d.id, d.data())))),
      aoFalhar,
    );
  }
}
