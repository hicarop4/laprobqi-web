/**
 * Testes das Security Rules (`docs/firestore.rules`) no emulador do
 * Firestore. Rodam com `npm run test:regras`, que sobe o emulador num projeto
 * fictício (`demo-laprobqi`) — nenhum banco real é tocado.
 *
 * As regras são a barreira de segurança de verdade (RNF-03): a interface
 * esconde telas, mas qualquer pessoa pode falar direto com o Firestore pelo
 * SDK. Por isso cada caso aqui é escrito do ponto de vista de quem tenta
 * contornar a interface.
 */
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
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
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  setLogLevel,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from "firebase/firestore";

const HORA_MS = 60 * 60 * 1000;

let ambiente: RulesTestEnvironment;

/** O contexto devolve a API compat; as funções modulares aceitam a mesma instância. */
function banco(contexto: RulesTestContext): Firestore {
  return contexto.firestore() as unknown as Firestore;
}

/** Contas usadas nos testes. `intruso` tem conta no Auth, mas nenhum perfil. */
const CONTAS = {
  coordenador: { uid: "coord", email: "coord@ufv.br" },
  aluno: { uid: "aluno", email: "aluno@ufv.br" },
  outroAluno: { uid: "outro", email: "outro@ufv.br" },
  pendente: { uid: "pendente", email: "pendente@ufv.br" },
  coordenadorSuspenso: { uid: "suspenso", email: "suspenso@ufv.br" },
  intruso: { uid: "intruso", email: "intruso@gmail.com" },
} as const;

type Conta = keyof typeof CONTAS;

function como(conta: Conta): Firestore {
  const { uid, email } = CONTAS[conta];
  return banco(ambiente.authenticatedContext(uid, { email }));
}

function anonimo(): Firestore {
  return banco(ambiente.unauthenticatedContext());
}

/**
 * `REGRAS` troca o arquivo testado — útil para conferir que os testes
 * reprovam uma versão antiga das regras.
 */
const ARQUIVO_REGRAS = process.env.REGRAS ?? "docs/firestore.rules";

beforeAll(async () => {
  // Cada recusa esperada sairia no console como erro do SDK.
  setLogLevel("silent");
  ambiente = await initializeTestEnvironment({
    projectId: "demo-laprobqi",
    firestore: { rules: readFileSync(ARQUIVO_REGRAS, "utf8") },
  });
});

afterAll(async () => {
  await ambiente?.cleanup();
});

/** Estado inicial, gravado sem passar pelas regras. */
beforeEach(async () => {
  await ambiente.clearFirestore();
  await ambiente.withSecurityRulesDisabled(async (contexto) => {
    const db = banco(contexto);
    const futuro = Date.now() + 24 * HORA_MS;
    await Promise.all([
      // Perfil do Android: sem `status`, vale como aprovado.
      setDoc(doc(db, "usuarios/coord"), {
        id: "coord",
        nome: "Coordenadora",
        email: CONTAS.coordenador.email,
        nivelAcesso: "COORDENADOR",
      }),
      setDoc(doc(db, "usuarios/aluno"), {
        id: "aluno",
        nome: "Aluno",
        email: CONTAS.aluno.email,
        nivelAcesso: "ALUNO",
        status: "APROVADO",
      }),
      setDoc(doc(db, "usuarios/outro"), {
        id: "outro",
        nome: "Outro Aluno",
        email: CONTAS.outroAluno.email,
        nivelAcesso: "ALUNO",
      }),
      setDoc(doc(db, "usuarios/pendente"), {
        id: "pendente",
        nome: "Pendente",
        email: CONTAS.pendente.email,
        nivelAcesso: "ALUNO",
        status: "PENDENTE",
      }),
      setDoc(doc(db, "usuarios/suspenso"), {
        id: "suspenso",
        nome: "Coordenador Suspenso",
        email: CONTAS.coordenadorSuspenso.email,
        nivelAcesso: "COORDENADOR",
        status: "REJEITADO",
      }),
      setDoc(doc(db, "equipamentos/eq1"), {
        id: "eq1",
        nome: "Autoclave",
        status: "DISPONIVEL",
        emManutencao: false,
      }),
      setDoc(doc(db, "produtos/p1"), { nome: "Glicose", codigo: "ACU", quantidade: 10, unidade: "g" }),
      setDoc(doc(db, "reservas/r-aluno"), {
        id: "r-aluno",
        equipamentoId: "eq1",
        usuarioId: "aluno",
        status: "ATIVA",
        horaInicio: Timestamp.fromMillis(futuro),
        horaFim: Timestamp.fromMillis(futuro + HORA_MS),
      }),
      setDoc(doc(db, "reservas/r-agora"), {
        id: "r-agora",
        equipamentoId: "eq1",
        usuarioId: "aluno",
        status: "ATIVA",
        horaInicio: Timestamp.fromMillis(Date.now() - HORA_MS),
        horaFim: Timestamp.fromMillis(Date.now() + HORA_MS),
      }),
      setDoc(doc(db, "presencas_lab/pr1"), { usuarioId: "aluno", usuarioNome: "Aluno", status: "SAIU" }),
      setDoc(doc(db, "logs_reservas/l1"), { usuarioId: "aluno", status: "ATIVA" }),
      setDoc(doc(db, "configuracoes/documentos"), { urlPastaGoogleDrive: "https://drive.google.com/x" }),
      setDoc(doc(db, "configuracoes/checklist"), { itens: ["Bancada limpa"] }),
      setDoc(doc(db, "solicitacoes_coordenador/s-outro"), {
        nome: "Outro",
        email: CONTAS.outroAluno.email,
        status: "PENDENTE",
        dataSolicitacao: "1700000000000",
      }),
    ]);
  });
});

/** Reserva nova válida, em nome de `usuarioId`, daqui a dois dias. */
function novaReserva(usuarioId: string) {
  const inicio = Date.now() + 48 * HORA_MS;
  return {
    equipamentoId: "eq1",
    usuarioId,
    status: "ATIVA",
    horaInicio: Timestamp.fromMillis(inicio),
    horaFim: Timestamp.fromMillis(inicio + HORA_MS),
  };
}

// ---------------------------------------------------------------------------
// SEG-01 — conta no Auth não é o mesmo que membro do laboratório
// ---------------------------------------------------------------------------

describe("conta sem perfil (qualquer pessoa que crie uma conta pelo SDK)", () => {
  const db = () => como("intruso");

  it("não lê equipamentos, reservas, produtos, presenças, logs nem configurações", async () => {
    await assertFails(getDoc(doc(db(), "equipamentos/eq1")));
    await assertFails(getDocs(collection(db(), "reservas")));
    await assertFails(getDocs(collection(db(), "produtos")));
    await assertFails(getDocs(collection(db(), "presencas_lab")));
    await assertFails(getDocs(collection(db(), "logs_reservas")));
    await assertFails(getDoc(doc(db(), "configuracoes/documentos")));
    await assertFails(getDoc(doc(db(), "configuracoes/checklist")));
  });

  it("não altera nem apaga o estoque", async () => {
    await assertFails(updateDoc(doc(db(), "produtos/p1"), { quantidade: 0 }));
    await assertFails(deleteDoc(doc(db(), "produtos/p1")));
    await assertFails(setDoc(doc(db(), "produtos/novo"), { nome: "X", quantidade: 1 }));
  });

  it("não cria reservas, presenças nem logs, nem em nome próprio", async () => {
    await assertFails(addDoc(collection(db(), "reservas"), novaReserva("intruso")));
    await assertFails(addDoc(collection(db(), "presencas_lab"), { usuarioId: "intruso" }));
    await assertFails(addDoc(collection(db(), "logs_reservas"), { usuarioId: "intruso" }));
  });

  it("não cria o próprio perfil", async () => {
    await assertFails(
      setDoc(doc(db(), "usuarios/intruso"), { nome: "Eu", nivelAcesso: "COORDENADOR" }),
    );
  });

  it("lê o próprio perfil (inexistente), como o login faz", async () => {
    await assertSucceeds(getDoc(doc(db(), "usuarios/intruso")));
  });
});

describe("visitante sem login", () => {
  it("não lê nada", async () => {
    await assertFails(getDoc(doc(anonimo(), "equipamentos/eq1")));
    await assertFails(getDocs(collection(anonimo(), "produtos")));
    await assertFails(getDocs(collection(anonimo(), "solicitacoes_coordenador")));
  });
});

describe("cadastro pendente ou rejeitado", () => {
  it("o pendente lê o próprio perfil, para ver a situação", async () => {
    await assertSucceeds(getDoc(doc(como("pendente"), "usuarios/pendente")));
  });

  it("o pendente não lê nem escreve dados do laboratório", async () => {
    await assertFails(getDoc(doc(como("pendente"), "equipamentos/eq1")));
    await assertFails(updateDoc(doc(como("pendente"), "produtos/p1"), { quantidade: 0 }));
    await assertFails(addDoc(collection(como("pendente"), "reservas"), novaReserva("pendente")));
  });

  it("o Coordenador suspenso perde os poderes de Coordenador", async () => {
    const db = como("coordenadorSuspenso");
    await assertFails(getDocs(collection(db, "usuarios")));
    await assertFails(setDoc(doc(db, "equipamentos/eq2"), { nome: "Estufa" }));
    await assertFails(updateDoc(doc(db, "usuarios/aluno"), { nivelAcesso: "COORDENADOR" }));
  });
});

describe("membro aprovado (o uso normal continua funcionando)", () => {
  it("o Aluno lê equipamentos, reservas e a pasta de documentos", async () => {
    await assertSucceeds(getDoc(doc(como("aluno"), "equipamentos/eq1")));
    await assertSucceeds(getDocs(collection(como("aluno"), "reservas")));
    await assertSucceeds(getDoc(doc(como("aluno"), "configuracoes/documentos")));
  });

  it("o perfil do Android, sem `status`, conta como aprovado", async () => {
    await assertSucceeds(getDoc(doc(como("outroAluno"), "equipamentos/eq1")));
    await assertSucceeds(getDocs(collection(como("coordenador"), "usuarios")));
  });

  it("o Aluno movimenta o estoque, como no Android", async () => {
    await assertSucceeds(updateDoc(doc(como("aluno"), "produtos/p1"), { quantidade: 8 }));
  });

  it("o Aluno reserva em nome próprio, mas não no de outro", async () => {
    await assertSucceeds(addDoc(collection(como("aluno"), "reservas"), novaReserva("aluno")));
    await assertFails(addDoc(collection(como("aluno"), "reservas"), novaReserva("outro")));
  });

  it("o Coordenador reserva em nome de um membro", async () => {
    await assertSucceeds(addDoc(collection(como("coordenador"), "reservas"), novaReserva("aluno")));
  });

  it("o Aluno inicia o próprio uso numa escrita única (RF-09)", async () => {
    const db = como("aluno");
    const lote = writeBatch(db);
    lote.set(doc(db, "registros_uso/u1"), {
      usuarioId: "aluno",
      equipamentoId: "eq1",
      reservaId: "r-agora",
      status: "EM_ANDAMENTO",
    });
    lote.update(doc(db, "equipamentos/eq1"), { status: "EM_USO", usoAtualId: "u1" });
    await assertSucceeds(lote.commit());
  });

  it("o uso tem o id da reserva: a segunda gravação (outra aba) cai no mesmo registro", async () => {
    const db = como("aluno");
    const registro = {
      usuarioId: "aluno",
      equipamentoId: "eq1",
      reservaId: "r-agora",
      status: "EM_ANDAMENTO",
    };
    await assertSucceeds(setDoc(doc(db, "registros_uso/r-agora"), registro));
    await assertSucceeds(setDoc(doc(db, "registros_uso/r-agora"), registro));
  });

  it("um uso já encerrado não é reaberto", async () => {
    await ambiente.withSecurityRulesDisabled((contexto) =>
      setDoc(doc(banco(contexto), "registros_uso/r-agora"), {
        usuarioId: "aluno",
        equipamentoId: "eq1",
        reservaId: "r-agora",
        status: "FINALIZADO",
      }),
    );
    await assertFails(
      setDoc(doc(como("aluno"), "registros_uso/r-agora"), {
        usuarioId: "aluno",
        equipamentoId: "eq1",
        reservaId: "r-agora",
        status: "EM_ANDAMENTO",
      }),
    );
  });

  it("o Aluno envia checklist com o próprio nome e o horário do servidor", async () => {
    await assertSucceeds(
      addDoc(collection(como("aluno"), "checklists_limpeza"), {
        usuarioId: "aluno",
        usuarioNome: "Aluno",
        usuarioEmail: CONTAS.aluno.email,
        itens: [{ item: "Bancada limpa", feito: true }],
        enviadoEm: serverTimestamp(),
      }),
    );
  });

  it("o Coordenador exclui um membro guardando a conta em convites_cancelados", async () => {
    const db = como("coordenador");
    const lote = writeBatch(db);
    lote.set(doc(db, "convites_cancelados/outro%40ufv.br"), {
      uid: "outro",
      email: CONTAS.outroAluno.email,
      canceladoPorId: "coord",
    });
    lote.delete(doc(db, "usuarios/outro"));
    await assertSucceeds(lote.commit());
  });

  it("o membro excluído perde o acesso, embora a conta do Auth continue existindo", async () => {
    await ambiente.withSecurityRulesDisabled((contexto) =>
      deleteDoc(doc(banco(contexto), "usuarios/outro")),
    );
    await assertFails(getDoc(doc(como("outroAluno"), "equipamentos/eq1")));
    await assertFails(updateDoc(doc(como("outroAluno"), "produtos/p1"), { quantidade: 0 }));
  });
});

// ---------------------------------------------------------------------------
// SEG-02 — o próprio usuário só mexe nas preferências do perfil
// ---------------------------------------------------------------------------

describe("alteração do próprio perfil", () => {
  const perfil = () => doc(como("aluno"), "usuarios/aluno");

  it("aceita idioma e a marca do primeiro acesso (com o horário do servidor)", async () => {
    await assertSucceeds(updateDoc(perfil(), { idioma: "en" }));
    await assertSucceeds(updateDoc(perfil(), { primeiroAcessoEm: serverTimestamp() }));
  });

  it("recusa idioma fora da lista e primeiro acesso com data inventada", async () => {
    await assertFails(updateDoc(perfil(), { idioma: "fr" }));
    await assertFails(
      updateDoc(perfil(), { primeiroAcessoEm: Timestamp.fromMillis(Date.now() - 24 * HORA_MS) }),
    );
  });

  it("recusa trocar e-mail e nome (usados em aprovações e na assinatura dos checklists)", async () => {
    await assertFails(updateDoc(perfil(), { email: CONTAS.outroAluno.email }));
    await assertFails(updateDoc(perfil(), { nome: "Outro Aluno" }));
  });

  it("recusa autopromoção e autoaprovação", async () => {
    await assertFails(updateDoc(perfil(), { nivelAcesso: "COORDENADOR" }));
    await assertFails(updateDoc(doc(como("pendente"), "usuarios/pendente"), { status: "APROVADO" }));
    await assertFails(updateDoc(perfil(), { criadoPorId: "aluno" }));
  });

  it("recusa mexer no perfil de outra pessoa", async () => {
    await assertFails(updateDoc(doc(como("aluno"), "usuarios/outro"), { idioma: "en" }));
  });

  it("o Coordenador continua alterando perfis alheios", async () => {
    await assertSucceeds(updateDoc(doc(como("coordenador"), "usuarios/aluno"), { nome: "Aluno Silva" }));
    await assertSucceeds(updateDoc(doc(como("coordenador"), "usuarios/aluno"), { status: "REJEITADO" }));
  });
});

// ---------------------------------------------------------------------------
// SEG-03 — solicitação de perfil Coordenador presa ao e-mail de quem pede
// ---------------------------------------------------------------------------

describe("solicitação de perfil Coordenador", () => {
  const pedido = (email: string, extra: Record<string, unknown> = {}) => ({
    nome: "Fulano",
    email,
    status: "PENDENTE",
    dataSolicitacao: String(Date.now()),
    ...extra,
  });

  it("aceita o pedido para o e-mail da própria conta, sem diferenciar maiúsculas", async () => {
    await assertSucceeds(
      addDoc(collection(como("intruso"), "solicitacoes_coordenador"), pedido("Intruso@Gmail.com")),
    );
  });

  it("recusa o pedido para o e-mail de outra pessoa", async () => {
    await assertFails(
      addDoc(collection(como("intruso"), "solicitacoes_coordenador"), pedido("vitima@ufv.br")),
    );
  });

  it("recusa o pedido que já nasce aprovado ou com campos da decisão", async () => {
    const db = como("intruso");
    await assertFails(
      addDoc(collection(db, "solicitacoes_coordenador"), {
        ...pedido(CONTAS.intruso.email),
        status: "APROVADA",
      }),
    );
    await assertFails(
      addDoc(
        collection(db, "solicitacoes_coordenador"),
        pedido(CONTAS.intruso.email, { coordenadorAprovadorId: "coord" }),
      ),
    );
  });

  it("recusa o pedido sem login", async () => {
    await assertFails(addDoc(collection(anonimo(), "solicitacoes_coordenador"), pedido("x@ufv.br")));
  });

  it("quem pediu consulta os pedidos do próprio e-mail, como o Android faz", async () => {
    const db = como("outroAluno");
    await assertSucceeds(
      getDocs(
        query(
          collection(db, "solicitacoes_coordenador"),
          where("email", "==", CONTAS.outroAluno.email),
          where("status", "==", "PENDENTE"),
        ),
      ),
    );
  });

  it("um Aluno não lista os pedidos dos outros", async () => {
    await assertFails(getDocs(collection(como("aluno"), "solicitacoes_coordenador")));
    await assertFails(getDoc(doc(como("aluno"), "solicitacoes_coordenador/s-outro")));
  });

  it("só o Coordenador lista os pendentes e decide", async () => {
    const db = como("coordenador");
    await assertSucceeds(
      getDocs(query(collection(db, "solicitacoes_coordenador"), where("status", "==", "PENDENTE"))),
    );
    await assertSucceeds(updateDoc(doc(db, "solicitacoes_coordenador/s-outro"), { status: "REJEITADA" }));
    await assertFails(
      updateDoc(doc(como("outroAluno"), "solicitacoes_coordenador/s-outro"), { status: "APROVADA" }),
    );
  });
});

describe("histórico do estoque (movimentacoes_estoque)", () => {
  const movimentacao = (usuarioId: string, usuarioNome: string) => ({
    produtoId: "p1",
    produtoNome: "Glicose",
    unidade: "kg",
    tipo: "SAIDA",
    quantidadeAnterior: 5,
    quantidadeNova: 3,
    usuarioId,
    usuarioNome,
    dataHora: serverTimestamp(),
  });

  it("o Aluno registra a própria movimentação, com o nome do perfil e o horário do servidor", async () => {
    await assertSucceeds(
      addDoc(collection(como("aluno"), "movimentacoes_estoque"), movimentacao("aluno", "Aluno")),
    );
  });

  it("recusa movimentação em nome de outro, com nome trocado ou horário inventado", async () => {
    const colecao = collection(como("aluno"), "movimentacoes_estoque");
    await assertFails(addDoc(colecao, movimentacao("outro", "Aluno")));
    await assertFails(addDoc(colecao, movimentacao("aluno", "Outro Nome")));
    await assertFails(
      addDoc(colecao, { ...movimentacao("aluno", "Aluno"), dataHora: Timestamp.fromMillis(0) }),
    );
    await assertFails(addDoc(colecao, { ...movimentacao("aluno", "Aluno"), tipo: "QUALQUER" }));
  });

  it("conta sem perfil não registra", async () => {
    await assertFails(
      addDoc(collection(como("intruso"), "movimentacoes_estoque"), movimentacao("intruso", "")),
    );
  });

  it("só o Coordenador lê, e ninguém edita ou apaga", async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(banco(contexto), "movimentacoes_estoque/m1"), {
        ...movimentacao("aluno", "Aluno"),
        dataHora: Timestamp.now(),
      });
    });
    await assertFails(getDoc(doc(como("aluno"), "movimentacoes_estoque/m1")));
    await assertSucceeds(getDoc(doc(como("coordenador"), "movimentacoes_estoque/m1")));
    await assertFails(
      updateDoc(doc(como("coordenador"), "movimentacoes_estoque/m1"), { quantidadeNova: 99 }),
    );
    await assertFails(deleteDoc(doc(como("coordenador"), "movimentacoes_estoque/m1")));
  });
});

describe("mural de avisos", () => {
  const aviso = (autorId: string, autorNome: string) => ({
    titulo: "Reunião sexta",
    conteudo: "Pauta: **limpeza** e [planilha](https://exemplo.com).",
    fixado: false,
    autorId,
    autorNome,
    criadoEm: serverTimestamp(),
  });

  async function semear() {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(banco(contexto), "avisos/a1"), {
        ...aviso("coord", "Coordenadora"),
        criadoEm: Timestamp.now(),
      });
    });
  }

  it("só o Coordenador publica, em nome próprio e só com os campos do aviso", async () => {
    await assertSucceeds(addDoc(collection(como("coordenador"), "avisos"), aviso("coord", "Coordenadora")));
    await assertFails(addDoc(collection(como("aluno"), "avisos"), aviso("aluno", "Aluno")));
    await assertFails(addDoc(collection(como("coordenador"), "avisos"), aviso("aluno", "Coordenadora")));
    await assertFails(
      addDoc(collection(como("coordenador"), "avisos"), { ...aviso("coord", "Coordenadora"), html: "<b>" }),
    );
    await assertFails(
      addDoc(collection(como("coordenador"), "avisos"), { ...aviso("coord", "Coordenadora"), titulo: "" }),
    );
  });

  it("membros leem; conta sem perfil não", async () => {
    await semear();
    await assertSucceeds(getDoc(doc(como("aluno"), "avisos/a1")));
    await assertFails(getDoc(doc(como("intruso"), "avisos/a1")));
  });

  it("o Aluno não altera nem apaga avisos", async () => {
    await semear();
    await assertFails(updateDoc(doc(como("aluno"), "avisos/a1"), { titulo: "Mudei", editadoEm: serverTimestamp() }));
    await assertFails(deleteDoc(doc(como("aluno"), "avisos/a1")));
  });

  it("o Coordenador edita o texto com a marca de editado, e apaga", async () => {
    await semear();
    const ref = doc(como("coordenador"), "avisos/a1");
    await assertSucceeds(updateDoc(ref, { titulo: "Novo", editadoEm: serverTimestamp() }));
    await assertFails(updateDoc(ref, { autorId: "aluno", editadoEm: serverTimestamp() }));
    await assertSucceeds(deleteDoc(ref));
  });
});

// ---------------------------------------------------------------------------
// Casos extremos: se passar por outra pessoa e tomar equipamento alheio
// ---------------------------------------------------------------------------

describe("uso de equipamento: só com a própria reserva, deste equipamento, em andamento", () => {
  /** Lote de quem tenta marcar `equipamento` como em uso pela `reservaId`. */
  function iniciarUso(conta: Conta, equipamento: string, reservaId: string) {
    const db = como(conta);
    const lote = writeBatch(db);
    lote.set(doc(db, `registros_uso/${reservaId}`), {
      usuarioId: CONTAS[conta].uid,
      equipamentoId: equipamento,
      reservaId,
      status: "EM_ANDAMENTO",
    });
    lote.update(doc(db, `equipamentos/${equipamento}`), { status: "EM_USO", usoAtualId: reservaId });
    return lote.commit();
  }

  beforeEach(async () => {
    // O outro aluno está usando o eq2 agora, pela reserva dele.
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      const db = banco(contexto);
      await Promise.all([
        setDoc(doc(db, "equipamentos/eq2"), {
          id: "eq2",
          nome: "Centrífuga",
          status: "EM_USO",
          usoAtualId: "r-outro-agora",
          emManutencao: false,
        }),
        setDoc(doc(db, "reservas/r-outro-agora"), {
          equipamentoId: "eq2",
          usuarioId: "outro",
          status: "ATIVA",
          horaInicio: Timestamp.fromMillis(Date.now() - HORA_MS),
          horaFim: Timestamp.fromMillis(Date.now() + HORA_MS),
        }),
        setDoc(doc(db, "registros_uso/r-outro-agora"), {
          usuarioId: "outro",
          equipamentoId: "eq2",
          reservaId: "r-outro-agora",
          status: "EM_ANDAMENTO",
        }),
        setDoc(doc(db, "reservas/r-cancelada"), {
          equipamentoId: "eq2",
          usuarioId: "aluno",
          status: "CANCELADA",
          horaInicio: Timestamp.fromMillis(Date.now() - HORA_MS),
          horaFim: Timestamp.fromMillis(Date.now() + HORA_MS),
        }),
        // Reserva atual do aluno no eq2, que começa logo depois da do outro
        // (horários colados): quem chega assume o equipamento.
        setDoc(doc(db, "reservas/r-aluno-eq2"), {
          equipamentoId: "eq2",
          usuarioId: "aluno",
          status: "ATIVA",
          horaInicio: Timestamp.fromMillis(Date.now() - 60 * 1000),
          horaFim: Timestamp.fromMillis(Date.now() + HORA_MS),
        }),
      ]);
    });
  });

  it("não toma o equipamento com uma reserva de outro equipamento", async () => {
    // r-agora é do aluno e está em andamento, mas é do eq1.
    await assertFails(iniciarUso("aluno", "eq2", "r-agora"));
  });

  it("não toma o equipamento com uma reserva que ainda não começou", async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(banco(contexto), "reservas/r-futura-eq2"), {
        equipamentoId: "eq2",
        usuarioId: "aluno",
        status: "ATIVA",
        horaInicio: Timestamp.fromMillis(Date.now() + 24 * HORA_MS),
        horaFim: Timestamp.fromMillis(Date.now() + 25 * HORA_MS),
      });
    });
    await assertFails(iniciarUso("aluno", "eq2", "r-futura-eq2"));
  });

  it("não toma o equipamento com uma reserva cancelada", async () => {
    await assertFails(iniciarUso("aluno", "eq2", "r-cancelada"));
  });

  it("assume o equipamento com a própria reserva em andamento dele (horários colados)", async () => {
    await assertSucceeds(iniciarUso("aluno", "eq2", "r-aluno-eq2"));
  });
});

describe("ninguém escreve no histórico em nome de outra pessoa", () => {
  const log = (usuarioId: string, usuarioNome: string) => ({
    equipamentoId: "eq1",
    equipamentoNome: "Autoclave",
    usuarioId,
    usuarioNome,
    status: "ATIVA",
  });

  it("o Aluno registra log só com o próprio id e o próprio nome", async () => {
    const db = como("aluno");
    await assertSucceeds(addDoc(collection(db, "logs_reservas"), log("aluno", "Aluno")));
    await assertFails(addDoc(collection(db, "logs_reservas"), log("outro", "Outro Aluno")));
    await assertFails(addDoc(collection(db, "logs_reservas"), log("aluno", "Coordenadora")));
  });

  it("o Coordenador registra log ao agir na reserva de um membro", async () => {
    await assertSucceeds(
      addDoc(collection(como("coordenador"), "logs_reservas"), log("outro", "Outro Aluno")),
    );
  });

  it("o Aluno não reserva com o nome de outra pessoa", async () => {
    const db = como("aluno");
    await assertFails(
      addDoc(collection(db, "reservas"), { ...novaReserva("aluno"), usuarioNome: "Coordenadora" }),
    );
    await assertSucceeds(addDoc(collection(db, "reservas"), { ...novaReserva("aluno"), usuarioNome: "Aluno" }));
  });

  it("o Coordenador reserva com o nome do membro", async () => {
    await assertSucceeds(
      addDoc(collection(como("coordenador"), "reservas"), {
        ...novaReserva("outro"),
        usuarioNome: "Outro Aluno",
      }),
    );
  });
});

describe("limites de tamanho do aviso com acentos e emoji", () => {
  const aviso = (titulo: string, conteudo: string) => ({
    titulo,
    conteudo,
    fixado: false,
    autorId: "coord",
    autorNome: "Coordenadora",
    criadoEm: serverTimestamp(),
  });

  it("aceita título e texto no limite da tela, mesmo só com letras acentuadas", async () => {
    const db = como("coordenador");
    await assertSucceeds(addDoc(collection(db, "avisos"), aviso("ã".repeat(150), "ç".repeat(20000))));
  });

  it("aceita um título de 150 unidades da tela feito de emoji", async () => {
    // "😀" conta 2 no `length` do JavaScript, que é o que a tela limita.
    await assertSucceeds(addDoc(collection(como("coordenador"), "avisos"), aviso("😀".repeat(75), "ok")));
  });

  it("recusa passar do limite", async () => {
    const db = como("coordenador");
    await assertFails(addDoc(collection(db, "avisos"), aviso("a".repeat(151), "ok")));
    await assertFails(addDoc(collection(db, "avisos"), aviso("ok", "a".repeat(20001))));
  });
});
