import {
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
} from "firebase/firestore";

import { FirebaseNaoConfiguradoError, db, firebaseConfigurado } from "@/lib/firebase";
import { COLECOES } from "@/lib/collections";
import { paraData } from "@/models/reserva";
import type { ItemChecklist } from "@/models/checklist";
import {
  StatusPresenca,
  dataLegada,
  horaLegada,
  ordenarPorEntradaDesc,
  type Localizacao,
  type PresencaLab,
} from "@/models/presenca";
import type { NovaEntrada, PresencaRepository } from "@/repositories/presenca.repository";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/**
 * CAMADA DE ACESSO A DADOS — implementação Firestore do
 * {@link PresencaRepository}.
 *
 * As consultas usam só filtros de igualdade (`usuarioId`, `status`), que o
 * Firestore atende com os índices simples; a ordenação é feita em memória.
 * Assim a web não depende de índices compostos que talvez não existam no
 * projeto de produção.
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

  /**
   * Converte o documento na entidade. Leitura defensiva: documentos do Android
   * não têm os campos novos, e qualquer campo pode faltar em dados legados.
   */
  private mapear(id: string, dados: DocumentData): PresencaLab {
    const texto = (campo: string) => (typeof dados[campo] === "string" ? dados[campo] : "");
    const local = dados["localizacaoEntrada"];
    const checklist = dados["checklistLimpeza"];
    return {
      id,
      usuarioId: texto("usuarioId"),
      usuarioNome: texto("usuarioNome"),
      usuarioEmail: texto("usuarioEmail"),
      dataEntrada: texto("dataEntrada"),
      horaEntrada: texto("horaEntrada"),
      dataSaida: texto("dataSaida"),
      horaSaida: texto("horaSaida"),
      dataHoraEntrada: paraData(dados["dataHoraEntrada"]),
      dataHoraSaida: paraData(dados["dataHoraSaida"]),
      ...(ehLocalizacao(local) && { localizacaoEntrada: local }),
      ...(Array.isArray(checklist) && { checklistLimpeza: checklist.filter(ehItemChecklist) }),
      status: dados["status"] === StatusPresenca.PRESENTE ? StatusPresenca.PRESENTE : StatusPresenca.SAIU,
    };
  }

  async buscarPresencaAtiva(usuarioId: string): Promise<PresencaLab | null> {
    const snap = await getDocs(
      query(
        this.colecao,
        where("usuarioId", "==", usuarioId),
        where("status", "==", StatusPresenca.PRESENTE),
      ),
    );
    const ativas = ordenarPorEntradaDesc(snap.docs.map((d) => this.mapear(d.id, d.data())));
    return ativas[0] ?? null;
  }

  async registrarEntrada(entrada: NovaEntrada): Promise<PresencaLab> {
    const ref = doc(this.colecao);
    const agora = new Date();
    const presenca: PresencaLab = {
      id: ref.id,
      usuarioId: entrada.usuarioId,
      usuarioNome: entrada.usuarioNome,
      usuarioEmail: entrada.usuarioEmail,
      dataEntrada: dataLegada(agora),
      horaEntrada: horaLegada(agora),
      dataSaida: "",
      horaSaida: "",
      localizacaoEntrada: entrada.localizacao,
      status: StatusPresenca.PRESENTE,
    };
    await setDoc(ref, {
      id: ref.id,
      usuarioId: presenca.usuarioId,
      usuarioNome: presenca.usuarioNome,
      usuarioEmail: presenca.usuarioEmail,
      // Strings para o Android (RNF-11), no fuso do laboratório.
      dataEntrada: presenca.dataEntrada,
      horaEntrada: presenca.horaEntrada,
      dataSaida: "",
      horaSaida: "",
      // Instante do servidor (RF-04): não depende do relógio do computador,
      // que pode estar errado — ou ser adiantado de propósito.
      dataHoraEntrada: serverTimestamp(),
      localizacaoEntrada: entrada.localizacao,
      status: StatusPresenca.PRESENTE,
    });
    return { ...presenca, dataHoraEntrada: agora };
  }

  async registrarSaida(presencaId: string, checklist: ItemChecklist[]): Promise<void> {
    const agora = new Date();
    await updateDoc(doc(this.colecao, presencaId), {
      dataSaida: dataLegada(agora),
      horaSaida: horaLegada(agora),
      dataHoraSaida: serverTimestamp(),
      checklistLimpeza: checklist.map(({ item, feito }) => ({ item, feito })),
      status: StatusPresenca.SAIU,
    });
  }

  escutarPresencasDoUsuario(
    usuarioId: string,
    aoReceber: AoReceber<PresencaLab[]>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta {
    return onSnapshot(
      query(this.colecao, where("usuarioId", "==", usuarioId)),
      (snap) =>
        aoReceber(
          ordenarPorEntradaDesc(
            // `estimate`: logo após o check-in, o horário do servidor ainda não
            // voltou; usa-se a estimativa local em vez de mostrar "sem horário".
            snap.docs.map((d) => this.mapear(d.id, d.data({ serverTimestamps: "estimate" }))),
          ),
        ),
      aoFalhar,
    );
  }
}

function ehLocalizacao(valor: unknown): valor is Localizacao {
  if (typeof valor !== "object" || valor === null) return false;
  const v = valor as Record<string, unknown>;
  return (
    typeof v["latitude"] === "number" &&
    typeof v["longitude"] === "number" &&
    typeof v["precisao"] === "number"
  );
}

function ehItemChecklist(valor: unknown): valor is ItemChecklist {
  if (typeof valor !== "object" || valor === null) return false;
  const v = valor as Record<string, unknown>;
  return typeof v["item"] === "string" && typeof v["feito"] === "boolean";
}
