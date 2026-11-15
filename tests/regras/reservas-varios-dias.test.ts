/**
 * Reservas de vários dias (BUG-01 da auditoria), testadas de ponta a ponta no
 * emulador: o repositório de verdade grava sob as Security Rules de verdade,
 * e uma consulta igual à do app Android confere se ele enxerga cada dia.
 * Roda com `npm run test:regras`.
 */
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestContext,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  Timestamp,
  addDoc,
  collection,
  doc,
  getDocs,
  query,
  setDoc,
  setLogLevel,
  updateDoc,
  where,
  type Firestore,
} from "firebase/firestore";

import { dataNoLaboratorio, instanteNoLaboratorio, somarDias } from "@/models/fuso-laboratorio";
import { StatusReserva } from "@/models/reserva";
import type { ReservaRepository } from "@/repositories/reserva.repository";

const HORA_MS = 60 * 60 * 1000;
const ARQUIVO_REGRAS = process.env.REGRAS ?? "docs/firestore.rules";

let ambiente: RulesTestEnvironment;
let ReservaRepositoryFirestore: new (firestore: Firestore) => ReservaRepository;

function banco(contexto: RulesTestContext): Firestore {
  return contexto.firestore() as unknown as Firestore;
}
const aluno = () => banco(ambiente.authenticatedContext("aluno", { email: "aluno@ufv.br" }));

/** Dias do laboratório a partir de daqui a três dias: `dia(0)`, `dia(1)`… */
const base = somarDias(dataNoLaboratorio(new Date()), 3);
const dia = (n: number) => somarDias(base, n);
const lab = (data: string, hora = "00:00") => instanteNoLaboratorio(data, hora)!;

const dados = (inicio: Date, fim: Date) => ({
  equipamentoId: "eq1",
  equipamentoNome: "Autoclave",
  usuarioId: "aluno",
  usuarioNome: "Aluno",
  periodo: { inicio, fim },
});

beforeAll(async () => {
  setLogLevel("silent");
  // O módulo do Firebase da aplicação lê a configuração ao ser importado;
  // valores de mentira bastam, já que o repositório recebe o banco do teste.
  process.env.NEXT_PUBLIC_FIREBASE_API_KEY ??= "chave-de-teste";
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ??= "demo-laprobqi";
  process.env.NEXT_PUBLIC_FIREBASE_APP_ID ??= "app-de-teste";
  ({ ReservaRepositoryFirestore } = await import("@/repositories/firestore/reserva.firestore"));
  ambiente = await initializeTestEnvironment({
    projectId: "demo-laprobqi",
    firestore: { rules: readFileSync(ARQUIVO_REGRAS, "utf8") },
  });
});

afterAll(async () => {
  await ambiente?.cleanup();
});

beforeEach(async () => {
  await ambiente.clearFirestore();
  await ambiente.withSecurityRulesDisabled(async (contexto) => {
    const db = banco(contexto);
    await setDoc(doc(db, "usuarios/aluno"), {
      id: "aluno",
      nome: "Aluno",
      email: "aluno@ufv.br",
      nivelAcesso: "ALUNO",
    });
    await setDoc(doc(db, "equipamentos/eq1"), { id: "eq1", nome: "Autoclave", status: "DISPONIVEL" });
  });
});

/** Documentos de reserva gravados, lidos sem passar pelas regras. */
async function documentos() {
  let lista: Record<string, unknown>[] = [];
  await ambiente.withSecurityRulesDisabled(async (contexto) => {
    const snap = await getDocs(collection(banco(contexto), "reservas"));
    lista = snap.docs.map((d) => ({ docId: d.id, ...d.data() }));
  });
  return lista;
}

describe("reserva de vários dias gravada pelo repositório", () => {
  it("vira um documento por dia, ligados pelo grupo, e volta agrupada", async () => {
    const repo = new ReservaRepositoryFirestore(aluno());
    const inicio = lab(dia(0), "22:00");
    const fim = lab(dia(2), "10:00");

    const reserva = await repo.criar(dados(inicio, fim));

    expect(reserva).toMatchObject({ horaInicio: inicio, horaFim: fim, status: StatusReserva.ATIVA });
    expect(reserva.segmentos).toHaveLength(3);
    const gravados = await documentos();
    expect(gravados).toHaveLength(3);
    expect(new Set(gravados.map((d) => d["grupoId"]))).toEqual(new Set([reserva.id]));
    const dias = gravados
      .map((d) => ({
        dataReserva: dataNoLaboratorio((d["dataReserva"] as Timestamp).toDate()),
        dataFim: dataNoLaboratorio((d["dataFim"] as Timestamp).toDate()),
        inicio: (d["horaInicio"] as Timestamp).toDate(),
        fim: (d["horaFim"] as Timestamp).toDate(),
      }))
      .sort((a, b) => a.inicio.getTime() - b.inicio.getTime());
    expect(dias).toEqual([
      { dataReserva: dia(0), dataFim: dia(0), inicio, fim: lab(dia(1)) },
      { dataReserva: dia(1), dataFim: dia(1), inicio: lab(dia(1)), fim: lab(dia(2)) },
      { dataReserva: dia(2), dataFim: dia(2), inicio: lab(dia(2)), fim },
    ]);
  });

  it("aparece na consulta de conflito do Android em cada um dos dias", async () => {
    const repo = new ReservaRepositoryFirestore(aluno());
    await repo.criar(dados(lab(dia(0), "22:00"), lab(dia(2), "10:00")));

    // A mesma consulta de `ReservaRepositoryFirestore.java` (verificarConflito).
    for (const n of [0, 1, 2]) {
      const snap = await getDocs(
        query(
          collection(aluno(), "reservas"),
          where("equipamentoId", "==", "eq1"),
          where("dataReserva", "==", Timestamp.fromDate(lab(dia(n)))),
          where("status", "==", "ATIVA"),
        ),
      );
      expect(snap.size, `dia ${n}`).toBe(1);
    }
  });

  it("uma reserva de um dia continua sendo um documento sem campos de grupo", async () => {
    const repo = new ReservaRepositoryFirestore(aluno());
    await repo.criar(dados(lab(dia(0), "08:00"), lab(dia(0), "10:00")));
    const [gravado, ...resto] = await documentos();
    expect(resto).toEqual([]);
    expect(gravado).not.toHaveProperty("grupoId");
  });

  it("alterar troca todos os dias numa escrita só", async () => {
    const repo = new ReservaRepositoryFirestore(aluno());
    const antiga = await repo.criar(dados(lab(dia(0), "22:00"), lab(dia(2), "10:00")));

    const nova = await repo.substituir(antiga, dados(lab(dia(1), "08:00"), lab(dia(2), "08:00")));

    const gravados = await documentos();
    const ativos = gravados.filter((d) => d["status"] === "ATIVA");
    const cancelados = gravados.filter((d) => d["status"] === "CANCELADA");
    expect(cancelados).toHaveLength(3);
    expect(ativos).toHaveLength(2);
    expect(new Set(ativos.map((d) => d["grupoId"]))).toEqual(new Set([nova.id]));
  });

  it("cancelar cancela todos os dias", async () => {
    const repo = new ReservaRepositoryFirestore(aluno());
    const reserva = await repo.criar(dados(lab(dia(0), "22:00"), lab(dia(2), "10:00")));
    await repo.cancelarReserva(reserva);
    expect((await documentos()).map((d) => d["status"])).toEqual(["CANCELADA", "CANCELADA", "CANCELADA"]);
  });
});

describe("regras dos dias de uma reserva de vários dias", () => {
  const segmento = (campos: Record<string, unknown>) => ({
    equipamentoId: "eq1",
    usuarioId: "aluno",
    status: "ATIVA",
    horaInicio: Timestamp.fromDate(lab(dia(1))),
    horaFim: Timestamp.fromDate(lab(dia(1), "10:00")),
    grupoId: "g1",
    grupoInicio: Timestamp.fromDate(lab(dia(0), "22:00")),
    grupoFim: Timestamp.fromDate(lab(dia(1), "10:00")),
    ...campos,
  });

  it("recusa grupo gravado já começado (abriria brecha no prazo de 2 h)", async () => {
    await assertFails(
      addDoc(
        collection(aluno(), "reservas"),
        segmento({ grupoInicio: Timestamp.fromMillis(Date.now() - HORA_MS) }),
      ),
    );
  });

  it("recusa dia fora do período do grupo", async () => {
    await assertFails(
      addDoc(
        collection(aluno(), "reservas"),
        segmento({ horaFim: Timestamp.fromDate(lab(dia(3))) }),
      ),
    );
  });

  it("o dono não muda o horário de um dia do grupo, só cancela", async () => {
    await ambiente.withSecurityRulesDisabled((c) => setDoc(doc(banco(c), "reservas/s1"), segmento({})));
    await assertFails(
      updateDoc(doc(aluno(), "reservas/s1"), {
        horaInicio: Timestamp.fromDate(lab(dia(1), "02:00")),
      }),
    );
    await assertSucceeds(updateDoc(doc(aluno(), "reservas/s1"), { status: "CANCELADA" }));
  });

  describe("depois que a reserva começou", () => {
    const agora = Date.now();
    beforeEach(async () => {
      await ambiente.withSecurityRulesDisabled(async (c) => {
        const db = banco(c);
        const grupo = {
          grupoId: "g1",
          grupoInicio: Timestamp.fromMillis(agora - HORA_MS),
          grupoFim: Timestamp.fromMillis(agora + 30 * HORA_MS),
        };
        await setDoc(doc(db, "reservas/hoje"), {
          equipamentoId: "eq1",
          usuarioId: "aluno",
          status: "ATIVA",
          horaInicio: Timestamp.fromMillis(agora - HORA_MS),
          horaFim: Timestamp.fromMillis(agora + HORA_MS),
          ...grupo,
        });
        await setDoc(doc(db, "reservas/amanha"), {
          equipamentoId: "eq1",
          usuarioId: "aluno",
          status: "ATIVA",
          horaInicio: Timestamp.fromMillis(agora + HORA_MS),
          horaFim: Timestamp.fromMillis(agora + 30 * HORA_MS),
          ...grupo,
        });
        // Reserva comum começando em 1 h: o prazo de 2 h continua valendo.
        await setDoc(doc(db, "reservas/comum"), {
          equipamentoId: "eq1",
          usuarioId: "aluno",
          status: "ATIVA",
          horaInicio: Timestamp.fromMillis(agora + HORA_MS),
          horaFim: Timestamp.fromMillis(agora + 2 * HORA_MS),
        });
      });
    });

    it("o dono encerra antes da hora: finaliza hoje e cancela o dia seguinte, mesmo a menos de 2 h", async () => {
      await assertSucceeds(updateDoc(doc(aluno(), "reservas/hoje"), { status: "FINALIZADA" }));
      await assertSucceeds(updateDoc(doc(aluno(), "reservas/amanha"), { status: "CANCELADA" }));
    });

    it("a exceção não vale para reserva comum nem para outra mudança", async () => {
      await assertFails(updateDoc(doc(aluno(), "reservas/comum"), { status: "CANCELADA" }));
      await assertFails(updateDoc(doc(aluno(), "reservas/amanha"), { status: "ATIVA", horaFim: Timestamp.fromMillis(agora + 40 * HORA_MS) }));
    });
  });
});
