/**
 * Popula um banco Firestore de **teste** com dados representativos do LaProBqi.
 *
 * Serve a dois propósitos: dispensar a criação manual de dezenas de documentos
 * no Console, e funcionar como documentação executável do schema — cada campo
 * abaixo é gravado com o mesmo tipo que o app Android grava em produção
 * (ver `docs/FIREBASE.md`). Se a web escrever um tipo diferente do que o
 * Android lê, o app em produção quebra; este arquivo é a referência do que é
 * certo.
 *
 * Uso:  npm run seed
 *
 * O script usa o SDK cliente (o mesmo da aplicação), então está sujeito às
 * Security Rules: precisa autenticar como Coordenador e só grava o que as
 * regras permitem. Isso é proposital — se o seed passa, as regras estão
 * publicadas corretamente.
 */

import { readFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

import { Timestamp, doc, getDoc, setDoc } from "firebase/firestore";
import { signInWithEmailAndPassword } from "firebase/auth";

import { COLECOES } from "../src/lib/collections";
import { StatusEquipamento } from "../src/models/equipamento";
import { NivelAcesso } from "../src/models/usuario";

/** Carrega o .env.local antes de qualquer import que leia process.env. */
function carregarEnvLocal(): void {
  let conteudo: string;
  try {
    conteudo = readFileSync(".env.local", "utf8");
  } catch {
    throw new Error("Arquivo .env.local não encontrado. Copie o .env.example e preencha.");
  }
  for (const linha of conteudo.split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)$/.exec(linha);
    if (!match) continue;
    const [, chave, bruto] = match;
    const valor = bruto.trim().replace(/^["']|["']$/g, "");
    if (valor) process.env[chave] = valor;
  }
}

carregarEnvLocal();

// ---------------------------------------------------------------------------
// Utilitários de data — as quatro convenções coexistentes no banco.
// ---------------------------------------------------------------------------

/** Instante a N dias de hoje (negativo = passado), com hora opcional. */
function emDias(dias: number, hora = 9, minuto = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  d.setHours(hora, minuto, 0, 0);
  return d;
}

/** Timestamp do Firestore — convenção de equipamentos, reservas, registros_uso, logs_reservas. */
const ts = (data: Date) => Timestamp.fromDate(data);

/** `yyyy-MM-dd` — convenção de presencas_lab. */
const dataIso = (d: Date) => d.toISOString().slice(0, 10);

/** `HH:mm` — convenção de presencas_lab. */
const horaCurta = (d: Date) =>
  `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

/** `dd/MM/yyyy HH:mm` — convenção de configuracoes/documentos. */
const dataHoraBr = (d: Date) =>
  `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/` +
  `${d.getFullYear()} ${horaCurta(d)}`;

/** Epoch em milissegundos como string — convenção de solicitacoes_coordenador. */
const epochString = (d: Date) => String(d.getTime());

// ---------------------------------------------------------------------------
// Dados
// ---------------------------------------------------------------------------

const EQUIPAMENTOS = [
  { nome: "Agitador Magnético com Aquecimento", descricao: "Agitador de bancada com placa aquecedora, até 350 °C.", status: StatusEquipamento.DISPONIVEL, emManutencao: false, linkPop: "https://drive.google.com/file/d/EXEMPLO-POP-001-agitador-magnetico/view"},
  { nome: "Autoclave Vertical 75 L", descricao: "Esterilização de meios de cultura e vidraria.", status: StatusEquipamento.DISPONIVEL, emManutencao: false, linkPop: "https://drive.google.com/file/d/EXEMPLO-POP-002-autoclave/view"},
  { nome: "Banho-Maria Termostático", descricao: "Banho com circulação, faixa de 5 a 100 °C.", status: StatusEquipamento.DISPONIVEL, emManutencao: false, linkPop: "https://drive.google.com/file/d/EXEMPLO-POP-003-banho-maria/view"},
  { nome: "Biorreator de Bancada 5 L", descricao: "Fermentador com controle de pH, temperatura e aeração.", status: StatusEquipamento.RESERVADO, emManutencao: false, linkPop: "https://drive.google.com/file/d/EXEMPLO-POP-004-biorreator/view"},
  { nome: "Centrífuga Refrigerada", descricao: "Até 15.000 rpm, controle de temperatura de -9 a 40 °C.", status: StatusEquipamento.EM_USO, emManutencao: false, linkPop: "https://drive.google.com/file/d/EXEMPLO-POP-005-centrifuga/view"},
  { nome: "Espectrofotômetro UV-Vis", descricao: "Leitura de 190 a 1100 nm, cubeta de quartzo.", status: StatusEquipamento.DISPONIVEL, emManutencao: false, linkPop: "https://drive.google.com/file/d/EXEMPLO-POP-006-espectrofotometro/view"},
  { nome: "Estufa de Secagem e Esterilização", descricao: "Estufa de circulação forçada, até 200 °C.", status: StatusEquipamento.DISPONIVEL, emManutencao: false },
  { nome: "pHmetro de Bancada", descricao: "Eletrodo de vidro combinado, compensação automática.", status: StatusEquipamento.DISPONIVEL, emManutencao: true, linkPop: "https://drive.google.com/file/d/EXEMPLO-POP-008-phmetro/view"},
];

/**
 * Mapa código → categoria/cor/hexColor, replicado de `Produto.java`. No Android
 * esses três campos são derivados do código e gravados desnormalizados; o seed
 * reproduz exatamente o mesmo comportamento.
 */
const CATEGORIAS: Record<string, { categoria: string; cor: string; hexColor: string }> = {
  COM: { categoria: "Reagentes Controlados", cor: "Azul", hexColor: "#2196F3" },
  PAA: { categoria: "Proteínas e Aminoácidos", cor: "Verde escuro", hexColor: "#1B5E20" },
  RGF: { categoria: "Reagentes Geladeira/Freezer", cor: "Azul escuro", hexColor: "#0D47A1" },
  COR: { categoria: "Corantes", cor: "Vinho", hexColor: "#880E4F" },
  SAIS: { categoria: "Sais", cor: "Laranja", hexColor: "#FF6F00" },
  ENZ: { categoria: "Enzimas", cor: "Azul Claro", hexColor: "#81D4FA" },
  MDC: { categoria: "Meios de Cultura", cor: "Roxo", hexColor: "#7B1FA2" },
  ACU: { categoria: "Açúcares", cor: "Rosa", hexColor: "#F48FB1" },
  IND: { categoria: "Reagentes não classificados/Indefinidos", cor: "Cinza", hexColor: "#9E9E9E" },
};

/**
 * `validadeEmDias: null` = produto sem validade aplicável; negativo = vencido.
 * `quantidadeMinima` (RF-12) é campo NOVO da web: `undefined` = sem mínimo.
 */
const PRODUTOS = [
  { nome: "Ácido Sulfúrico P.A.", codigo: "COM", quantidade: 2.5, unidade: "L", validadeEmDias: 400, observacoes: "Armazenar em capela.", quantidadeMinima: 1 },
  { nome: "Albumina Sérica Bovina (BSA)", codigo: "PAA", quantidade: 100, unidade: "g", validadeEmDias: 20, observacoes: "", quantidadeMinima: 50 },
  { nome: "Caseína Hidrolisada", codigo: "PAA", quantidade: 500, unidade: "g", validadeEmDias: 180, observacoes: "", quantidadeMinima: 200 },
  { nome: "Meio LB Broth", codigo: "MDC", quantidade: 1000, unidade: "g", validadeEmDias: 60, observacoes: "Meio de cultura para E. coli.", quantidadeMinima: 500 },
  { nome: "Ágar Bacteriológico", codigo: "MDC", quantidade: 250, unidade: "g", validadeEmDias: 5, observacoes: "Reposição urgente.", quantidadeMinima: 300 },
  { nome: "Celulase de Trichoderma reesei", codigo: "ENZ", quantidade: 50, unidade: "mL", validadeEmDias: -10, observacoes: "VENCIDO — descartar.", quantidadeMinima: 20 },
  { nome: "Glicose Anidra", codigo: "ACU", quantidade: 5, unidade: "kg", validadeEmDias: 700, observacoes: "", quantidadeMinima: 2 },
  { nome: "Azul de Metileno", codigo: "COR", quantidade: 25, unidade: "g", validadeEmDias: null, observacoes: "" },
  { nome: "Cloreto de Sódio P.A.", codigo: "SAIS", quantidade: 3, unidade: "kg", validadeEmDias: null, observacoes: "" },
  { nome: "Extrato de Levedura", codigo: "RGF", quantidade: 0, unidade: "g", validadeEmDias: 90, observacoes: "Estoque zerado — não deve aparecer na saída.", quantidadeMinima: 100 },
];

// ---------------------------------------------------------------------------
// Execução
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  // Importado aqui, e não no topo: `lib/firebase` lê process.env já na
  // importação, então precisa ocorrer depois de carregarEnvLocal().
  const { db, obterAuth } = await import("../src/lib/firebase");

  const projectId = process.env["NEXT_PUBLIC_FIREBASE_PROJECT_ID"];
  if (!projectId) {
    throw new Error("NEXT_PUBLIC_FIREBASE_PROJECT_ID vazio no .env.local.");
  }

  // Com stdin redirecionado, as perguntas pendentes de readline/promises nunca
  // resolvem quando a entrada chega ao fim, e o processo terminaria em silêncio
  // com código 0 — dando a falsa impressão de sucesso. Melhor recusar.
  if (!stdin.isTTY) {
    throw new Error(
      "O seed é interativo (confirmação e login). Rode `npm run seed` em um " +
        "terminal, sem redirecionar a entrada.",
    );
  }

  const rl = createInterface({ input: stdin, output: stdout });
  try {
    console.log(`\nEste script GRAVA dados no projeto Firebase: ${projectId}`);
    console.log("Use apenas em um projeto de TESTE — nunca no de produção do laboratório.\n");
    // O valor a digitar é mostrado de propósito: a trava existe para evitar
    // rodar no projeto errado, não para testar memória. Quem estivesse prestes
    // a gravar em produção leria aqui o nome do projeto de produção e pararia.
    const confirmacao = await rl.question(`Confirme digitando "${projectId}": `);
    if (confirmacao.trim() !== projectId) {
      console.log("\nConfirmação não confere. Nada foi gravado.");
      return;
    }

    console.log("\nAutentique-se como um usuário Coordenador do projeto de teste.");
    console.log("As credenciais são usadas apenas nesta execução e não são gravadas.\n");
    const email = (await rl.question("E-mail: ")).trim();
    const senha = await rl.question("Senha: ");

    const cred = await signInWithEmailAndPassword(obterAuth(), email, senha);
    const uid = cred.user.uid;
    console.log(`\nAutenticado como ${email} (uid ${uid}).`);

    // Confirma que o perfil existe e é COORDENADOR — sem isso as Security Rules
    // recusam a escrita em `equipamentos`, com um erro pouco explicativo.
    // O perfil vive em usuarios/{uid} e é ele que carrega o nivelAcesso; a
    // conta do Firebase Auth sozinha não basta. As Rules permitem que o próprio
    // usuário crie o seu documento, então o seed oferece criá-lo em vez de
    // exigir que seja feito à mão no Console.
    const refPerfil = doc(db, COLECOES.USUARIOS, uid);
    let perfil = await getDoc(refPerfil);

    if (!perfil.exists()) {
      throw new Error(
        `Não existe o documento usuarios/${uid}.

` +
          `  As Security Rules impedem que alguém se cadastre como COORDENADOR
` +
          `  (restrição de cadastro seletivo), então o primeiro Coordenador tem
` +
          `  de ser criado pelo Console — não há como o seed criá-lo.

` +
          `  Firestore Database > coleção "usuarios" > Adicionar documento
` +
          `  ID do documento (cole exatamente, sem "ID automático"):
` +
          `    ${uid}
` +
          `  Campos: id="${uid}", nome, email="${email}",
` +
          `          nivelAcesso="${NivelAcesso.COORDENADOR}"

` +
          `  Ver docs/FIREBASE.md, passo 6.`,
      );
    }

    // Um perfil que já existe nunca é promovido automaticamente: elevar
    // privilégio é decisão deliberada, não efeito colateral de um seed.
    if (perfil.data()?.["nivelAcesso"] !== NivelAcesso.COORDENADOR) {
      throw new Error(
        `usuarios/${uid} tem nivelAcesso "${perfil.data()?.["nivelAcesso"]}". ` +
          `As Security Rules exigem ${NivelAcesso.COORDENADOR} para gravar equipamentos. ` +
          `Ajuste pelo Console se for essa a intenção.`,
      );
    }
    const nomeUsuario = String(perfil.data()?.["nome"] ?? "Coordenador de Teste");

    // IDs fixos e determinísticos: reexecutar o seed sobrescreve os mesmos
    // documentos em vez de duplicá-los.
    const idEquipamento = (i: number) => `seed-equip-${String(i + 1).padStart(2, "0")}`;

    console.log("\nGravando equipamentos...");
    for (const [i, eq] of EQUIPAMENTOS.entries()) {
      const id = idEquipamento(i);
      await setDoc(doc(db, COLECOES.EQUIPAMENTOS, id), {
        id,
        nome: eq.nome,
        descricao: eq.descricao,
        status: eq.status,
        emManutencao: eq.emManutencao,
        // RF-10 — link do POP específico do equipamento. Campo NOVO da versão
        // web: não existe no app Android. Omitido quando ausente, pois o
        // Firestore recusa valores undefined.
        ...("linkPop" in eq ? { linkPop: eq.linkPop } : {}),
        dataCriacao: ts(emDias(-90)), // Timestamp, como o Android grava
      });
    }
    console.log(`  ${EQUIPAMENTOS.length} equipamentos.`);

    console.log("Gravando produtos...");
    for (const [i, p] of PRODUTOS.entries()) {
      const id = `seed-produto-${String(i + 1).padStart(2, "0")}`;
      const cat = CATEGORIAS[p.codigo] ?? CATEGORIAS["IND"]!;
      await setDoc(doc(db, COLECOES.PRODUTOS, id), {
        nome: p.nome,
        // O Android grava `tipo` com o valor de `categoria` — quirk preservado.
        tipo: cat.categoria,
        categoria: cat.categoria,
        codigo: p.codigo,
        cor: cat.cor,
        hexColor: cat.hexColor,
        quantidade: p.quantidade, // number, aceita fração
        unidade: p.unidade,
        validade: p.validadeEmDias === null ? null : ts(emDias(p.validadeEmDias)),
        observacoes: p.observacoes,
        // RF-12 — alerta de estoque abaixo do mínimo. Campo NOVO da versão web.
        ...("quantidadeMinima" in p ? { quantidadeMinima: p.quantidadeMinima } : {}),
      });
    }
    console.log(`  ${PRODUTOS.length} produtos.`);

    // presencas_lab usa STRINGS (yyyy-MM-dd + HH:mm), não Timestamps.
    console.log("Gravando presenças...");
    // Coordenadas aproximadas do campus da UFV em Viçosa/MG. Substituir pelas
    // do laboratório quando forem levantadas — é o centro do raio de 50 m.
    const LOCAL_LABORATORIO = { latitude: -20.7546, longitude: -42.8825 };
    const presencas = [
      { dias: -7, entrada: [8, 30], saida: [12, 0] },
      { dias: -5, entrada: [13, 15], saida: [18, 45] },
      { dias: -3, entrada: [9, 0], saida: [17, 30] },
      { dias: -1, entrada: [8, 0], saida: [11, 20] },
      { dias: 0, entrada: [8, 45], saida: null }, // ainda no laboratório (RF-05)
    ];
    for (const [i, pr] of presencas.entries()) {
      const id = `seed-presenca-${String(i + 1).padStart(2, "0")}`;
      const entrada = emDias(pr.dias, pr.entrada[0], pr.entrada[1]);
      const saida = pr.saida ? emDias(pr.dias, pr.saida[0], pr.saida[1]) : null;
      await setDoc(doc(db, COLECOES.PRESENCAS_LAB, id), {
        id,
        usuarioId: uid,
        usuarioNome: nomeUsuario,
        usuarioEmail: email,
        // Campos legados em string, mantidos para o app Android continuar
        // lendo o histórico de presenças (RNF-11).
        dataEntrada: dataIso(entrada),
        horaEntrada: horaCurta(entrada),
        dataSaida: saida ? dataIso(saida) : "",
        horaSaida: saida ? horaCurta(saida) : "",
        // Campos NOVOS da web: o RF-04 exige "timestamps precisos", que as
        // strings acima (precisão de minuto, sem fuso) não oferecem.
        dataHoraEntrada: ts(entrada),
        ...(saida ? { dataHoraSaida: ts(saida) } : {}),
        // O Android valida a proximidade mas não registra onde o usuário
        // estava, o que impede auditar a validação depois.
        localizacaoEntrada: {
          latitude: LOCAL_LABORATORIO.latitude,
          longitude: LOCAL_LABORATORIO.longitude,
          precisao: 12,
        },
        status: saida ? "SAIU" : "PRESENTE",
      });
    }
    console.log(`  ${presencas.length} presenças (1 com status PRESENTE).`);

    // reservas: horaInicio/horaFim são Timestamps COMPLETOS (data + hora).
    console.log("Gravando reservas...");
    // `diasFim` diferente de `dias` produz uma reserva que abrange vários dias
    // (RF-07) — o caso que o retorno dos usuários pediu explicitamente.
    const reservas = [
      { equip: 3, dias: 2, diasFim: 4, inicio: 9, fim: 12, status: "ATIVA" },
      { equip: 4, dias: -4, diasFim: -4, inicio: 14, fim: 17, status: "FINALIZADA" },
      { equip: 5, dias: -2, diasFim: -2, inicio: 8, fim: 10, status: "CANCELADA" },
    ];
    for (const [i, r] of reservas.entries()) {
      const id = `seed-reserva-${String(i + 1).padStart(2, "0")}`;
      const dia = emDias(r.dias, 0, 0);
      await setDoc(doc(db, COLECOES.RESERVAS, id), {
        id,
        equipamentoId: idEquipamento(r.equip),
        equipamentoNome: EQUIPAMENTOS[r.equip]!.nome,
        usuarioId: uid, // as Rules exigem que seja o próprio autenticado
        usuarioNome: nomeUsuario,
        dataReserva: ts(dia), // só a data, hora zerada
        // RF-07 — data de término, para reservas que abrangem dias diferentes.
        // Campo NOVO: existe no modelo Java, mas o Android nunca o grava.
        dataFim: ts(emDias(r.diasFim, 0, 0)),
        horaInicio: ts(emDias(r.dias, r.inicio)), // data + hora combinadas
        horaFim: ts(emDias(r.diasFim, r.fim)),
        status: r.status,
        dataCriacao: ts(emDias(r.dias - 1)),
      });
    }
    console.log(`  ${reservas.length} reservas.`);

    console.log("Gravando registros de uso...");
    const registros = [
      { equip: 4, dias: 0, status: "EM_ANDAMENTO", fim: null },
      { equip: 3, dias: -4, status: "FINALIZADO", fim: 17 },
    ];
    for (const [i, rg] of registros.entries()) {
      const id = `seed-registro-${String(i + 1).padStart(2, "0")}`;
      const inicio = emDias(rg.dias, 14);
      await setDoc(doc(db, COLECOES.REGISTROS_USO, id), {
        id,
        equipamentoId: idEquipamento(rg.equip),
        equipamentoNome: EQUIPAMENTOS[rg.equip]!.nome,
        usuarioId: uid,
        usuarioNome: nomeUsuario,
        reservaId: `seed-reserva-0${i + 1}`,
        dataInicio: ts(inicio),
        horaInicio: ts(inicio),
        ...(rg.fim === null
          ? {}
          : { dataFim: ts(emDias(rg.dias, rg.fim)), horaFim: ts(emDias(rg.dias, rg.fim)) }),
        status: rg.status,
        observacoes: "",
      });
    }
    console.log(`  ${registros.length} registros de uso.`);

    // logs_reservas: auditoria. Vocabulário de status difere de `reservas`.
    console.log("Gravando logs de reservas...");
    for (const [i, r] of reservas.entries()) {
      const id = `seed-log-${String(i + 1).padStart(2, "0")}`;
      const cancelada = r.status === "CANCELADA";
      await setDoc(doc(db, COLECOES.LOGS_RESERVAS, id), {
        id,
        equipamentoId: idEquipamento(r.equip),
        equipamentoNome: EQUIPAMENTOS[r.equip]!.nome,
        usuarioId: uid,
        usuarioNome: nomeUsuario,
        usuarioEmail: email,
        dataHoraInicio: ts(emDias(r.dias, r.inicio)),
        dataHoraFim: ts(emDias(r.dias, r.fim)),
        dataHoraReserva: ts(emDias(r.dias - 1)),
        // ATIVA | CONCLUIDA | CANCELADA — note CONCLUIDA, não FINALIZADA
        status: r.status === "FINALIZADA" ? "CONCLUIDA" : r.status,
        observacao: "",
        ...(cancelada
          ? {
              dataHoraCancelamento: ts(emDias(r.dias, r.inicio - 1)),
              motivoCancelamento: "Conflito de agenda do laboratório.",
            }
          : {}),
      });
    }
    console.log(`  ${reservas.length} logs.`);

    // solicitacoes_coordenador: datas são epoch em ms COMO STRING.
    console.log("Gravando solicitações de coordenador...");
    const solicitacoes = [
      { nome: "Ana Beatriz Rocha", email: "ana.rocha@example.edu.br", status: "PENDENTE", dias: -2 },
      { nome: "Carlos Eduardo Lima", email: "carlos.lima@example.edu.br", status: "REJEITADA", dias: -20 },
    ];
    for (const [i, s] of solicitacoes.entries()) {
      const id = `seed-solicitacao-${String(i + 1).padStart(2, "0")}`;
      await setDoc(doc(db, COLECOES.SOLICITACOES_COORDENADOR, id), {
        id,
        nome: s.nome,
        email: s.email,
        status: s.status,
        dataSolicitacao: epochString(emDias(s.dias)), // string com epoch ms
        ...(s.status === "REJEITADA"
          ? {
              coordenadorAprovadorId: uid,
              coordenadorAprovadorNome: nomeUsuario,
              dataAprovacao: epochString(emDias(s.dias + 1)),
              motivoRejeicao: "Solicitante não faz parte da equipe do laboratório.",
            }
          : {}),
      });
    }
    console.log(`  ${solicitacoes.length} solicitações (1 PENDENTE).`);

    // projetos: coleção NOVA da versão web (caso de uso "Gerenciar projetos").
    // No Android o botão existe mas está desabilitado.
    console.log("Gravando projetos...");
    const projetos = [
      {
        nome: "Produção de bioetanol a partir de bagaço de cana",
        descricao: "Hidrólise enzimática e fermentação de resíduos lignocelulósicos.",
      },
      {
        nome: "Caracterização de proteases fúngicas",
        descricao: "Isolamento e caracterização bioquímica de proteases de fungos filamentosos.",
      },
    ];
    for (const [i, pj] of projetos.entries()) {
      const id = `seed-projeto-${String(i + 1).padStart(2, "0")}`;
      await setDoc(doc(db, COLECOES.PROJETOS, id), {
        id,
        nome: pj.nome,
        descricao: pj.descricao,
        // Só há um usuário no banco de teste; um projeto fica sem alunos para
        // exercitar o caso vazio.
        alunos: i === 0 ? [uid] : [],
        dataCriacao: ts(emDias(-60)),
      });
    }
    console.log(`  ${projetos.length} projetos.`);

    // configuracoes/documentos: documento único, datas em dd/MM/yyyy HH:mm.
    console.log("Gravando configuração de documentos...");
    await setDoc(doc(db, COLECOES.CONFIGURACOES, "documentos"), {
      urlPastaGoogleDrive: "https://drive.google.com/drive/folders/EXEMPLO-SUBSTITUIR",
      instrucoes:
        "POPs e manuais dos equipamentos. Solicite acesso ao coordenador caso a pasta não abra.",
      ultimaAtualizacao: dataHoraBr(new Date()),
      atualizadoPor: email,
    });
    console.log("  configuracoes/documentos.");

    console.log("\nSeed concluído. Rode `npm run dev` e acesse http://localhost:3000/login\n");
  } finally {
    rl.close();
  }
}

main()
  .then(() => process.exit(0))
  .catch((e: unknown) => {
    console.error("\nFalha no seed:", e instanceof Error ? e.message : e);
    process.exit(1);
  });
