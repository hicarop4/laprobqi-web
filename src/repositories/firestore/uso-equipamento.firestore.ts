import {
  Timestamp,
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  writeBatch,
  type DocumentData,
  type Firestore,
} from "firebase/firestore";

import { FirebaseNaoConfiguradoError, db, firebaseConfigurado } from "@/lib/firebase";
import { COLECOES } from "@/lib/collections";
import { StatusEquipamento } from "@/models/equipamento";
import { dataNoLaboratorio, instanteNoLaboratorio } from "@/models/fuso-laboratorio";
import { StatusRegistroUso, type RegistroUso } from "@/models/registro-uso";
import { StatusReserva, paraData, type Reserva } from "@/models/reserva";
import type { UsoEquipamentoRepository } from "@/repositories/uso-equipamento.repository";

/** Meia-noite de Brasília do dia do instante — `dataInicio`/`dataFim`, como no Android. */
function inicioDoDia(instante: Date): Timestamp {
  return Timestamp.fromDate(instanteNoLaboratorio(dataNoLaboratorio(instante))!);
}

/** Campos de início no formato do schema definido pelo Android. */
function camposInicio(inicio: Date) {
  return { dataInicio: inicioDoDia(inicio), horaInicio: Timestamp.fromDate(inicio) };
}

/** Campos de fim no mesmo formato. */
function camposFim(fim: Date) {
  return { dataFim: inicioDoDia(fim), horaFim: Timestamp.fromDate(fim) };
}

/**
 * CAMADA DE ACESSO A DADOS — implementação Firestore do
 * {@link UsoEquipamentoRepository}. Cada operação é um `writeBatch`: ou os
 * três documentos mudam, ou nenhum.
 *
 * O registro de uso tem o **mesmo id da reserva** (uma reserva, um uso). Com
 * id aleatório, duas abas abertas conferiam "não há uso aberto" ao mesmo
 * tempo e criavam dois registros; só um era encerrado, e o equipamento podia
 * ficar preso em "Em uso". Com o id fixo, a segunda gravação cai no mesmo
 * documento, e as regras não deixam reabrir um uso já encerrado.
 */
export class UsoEquipamentoRepositoryFirestore implements UsoEquipamentoRepository {
  constructor(private readonly firestore: Firestore = db) {}

  private colecao(nome: string) {
    if (!firebaseConfigurado()) throw new FirebaseNaoConfiguradoError();
    return collection(this.firestore, nome);
  }

  private mapear(id: string, dados: DocumentData): RegistroUso | null {
    const inicio = paraData(dados["horaInicio"]);
    if (!inicio) return null;
    return {
      id,
      equipamentoId: dados["equipamentoId"] ?? "",
      equipamentoNome: dados["equipamentoNome"] ?? "",
      usuarioId: dados["usuarioId"] ?? "",
      usuarioNome: dados["usuarioNome"] ?? "",
      reservaId: dados["reservaId"] ?? "",
      inicio,
      fim: paraData(dados["horaFim"]),
      status:
        dados["status"] === StatusRegistroUso.FINALIZADO
          ? StatusRegistroUso.FINALIZADO
          : StatusRegistroUso.EM_ANDAMENTO,
      observacoes: typeof dados["observacoes"] === "string" ? dados["observacoes"] : "",
    };
  }

  async buscarUsoAberto(usuarioId: string, reservaId: string): Promise<RegistroUso | null> {
    // `usuarioId` no filtro não é redundante: as regras só deixam o aluno ler
    // os próprios registros, e a consulta precisa provar isso.
    const snap = await getDocs(
      query(
        this.colecao(COLECOES.REGISTROS_USO),
        where("usuarioId", "==", usuarioId),
        where("reservaId", "==", reservaId),
        where("status", "==", StatusRegistroUso.EM_ANDAMENTO),
      ),
    );
    const registros = snap.docs
      .map((d) => this.mapear(d.id, d.data()))
      .filter((r): r is RegistroUso => r !== null);
    return registros[0] ?? null;
  }

  async obterUsoAtualDoEquipamento(equipamentoId: string): Promise<string | null> {
    const snap = await getDoc(doc(this.colecao(COLECOES.EQUIPAMENTOS), equipamentoId));
    const valor = snap.data()?.["usoAtualId"];
    return typeof valor === "string" ? valor : null;
  }

  async iniciarUso(
    reserva: Reserva,
    inicio: Date,
    marcarEquipamento: boolean,
  ): Promise<RegistroUso> {
    const ref = doc(this.colecao(COLECOES.REGISTROS_USO), reserva.id!);
    const registro: RegistroUso = {
      id: ref.id,
      equipamentoId: reserva.equipamentoId,
      equipamentoNome: reserva.equipamentoNome,
      usuarioId: reserva.usuarioId,
      usuarioNome: reserva.usuarioNome,
      reservaId: reserva.id!,
      inicio,
      status: StatusRegistroUso.EM_ANDAMENTO,
      observacoes: "",
    };
    const lote = writeBatch(this.firestore);
    lote.set(ref, {
      id: ref.id,
      equipamentoId: registro.equipamentoId,
      equipamentoNome: registro.equipamentoNome,
      usuarioId: registro.usuarioId,
      usuarioNome: registro.usuarioNome,
      reservaId: registro.reservaId,
      ...camposInicio(inicio),
      status: StatusRegistroUso.EM_ANDAMENTO,
      observacoes: "",
    });
    if (marcarEquipamento) {
      // As regras conferem, no estado final do lote, que `usoAtualId` aponta
      // para um registro aberto deste usuário e deste equipamento.
      lote.update(doc(this.colecao(COLECOES.EQUIPAMENTOS), reserva.equipamentoId), {
        status: StatusEquipamento.EM_USO,
        usoAtualId: ref.id,
      });
    }
    await lote.commit();
    return registro;
  }

  async encerrarUso(registro: RegistroUso, fim: Date, liberarEquipamento: boolean): Promise<void> {
    const lote = writeBatch(this.firestore);
    lote.update(doc(this.colecao(COLECOES.REGISTROS_USO), registro.id!), {
      ...camposFim(fim),
      status: StatusRegistroUso.FINALIZADO,
    });
    lote.update(doc(this.colecao(COLECOES.RESERVAS), registro.reservaId), {
      status: StatusReserva.FINALIZADA,
    });
    if (liberarEquipamento) {
      lote.update(doc(this.colecao(COLECOES.EQUIPAMENTOS), registro.equipamentoId), {
        status: StatusEquipamento.DISPONIVEL,
        usoAtualId: deleteField(),
      });
    }
    await lote.commit();
  }

  async registrarUsoConcluido(reserva: Reserva, fim: Date): Promise<void> {
    const ref = doc(this.colecao(COLECOES.REGISTROS_USO), reserva.id!);
    const lote = writeBatch(this.firestore);
    lote.set(ref, {
      id: ref.id,
      equipamentoId: reserva.equipamentoId,
      equipamentoNome: reserva.equipamentoNome,
      usuarioId: reserva.usuarioId,
      usuarioNome: reserva.usuarioNome,
      reservaId: reserva.id!,
      ...camposInicio(reserva.horaInicio),
      ...camposFim(fim),
      status: StatusRegistroUso.FINALIZADO,
      observacoes: "",
    });
    lote.update(doc(this.colecao(COLECOES.RESERVAS), reserva.id!), {
      status: StatusReserva.FINALIZADA,
    });
    await lote.commit();
  }
}
