/**
 * CAMADA DE DOMÍNIO — entidade Produto (coleção Firestore `produtos`).
 * Estoque de reagentes. Espelha o `Produto` do app Android, acrescido do
 * estoque mínimo exigido pelo RF-12.
 */

import { dataNoLaboratorio, instanteNoLaboratorio } from "@/models/fuso-laboratorio";

/** Códigos de categoria usados pelo laboratório, replicados de `Produto.java`. */
export const CATEGORIAS_PRODUTO = {
  COM: { rotulo: "Reagentes Controlados", cor: "Azul", hexColor: "#2196F3" },
  PAA: { rotulo: "Proteínas e Aminoácidos", cor: "Verde escuro", hexColor: "#1B5E20" },
  RGF: { rotulo: "Reagentes Geladeira/Freezer", cor: "Azul escuro", hexColor: "#0D47A1" },
  COR: { rotulo: "Corantes", cor: "Vinho", hexColor: "#880E4F" },
  SAIS: { rotulo: "Sais", cor: "Laranja", hexColor: "#FF6F00" },
  ENZ: { rotulo: "Enzimas", cor: "Azul Claro", hexColor: "#81D4FA" },
  MDC: { rotulo: "Meios de Cultura", cor: "Roxo", hexColor: "#7B1FA2" },
  ACU: { rotulo: "Açúcares", cor: "Rosa", hexColor: "#F48FB1" },
  FFT: { rotulo: "Fosfatos", cor: "Lilás", hexColor: "#BA68C8" },
  BASE: { rotulo: "Bases", cor: "Amarelo", hexColor: "#FFEB3B" },
  IND: { rotulo: "Reagentes não classificados/Indefinidos", cor: "Cinza", hexColor: "#9E9E9E" },
} as const;

export type CodigoCategoria = keyof typeof CATEGORIAS_PRODUTO;

/** Códigos na ordem em que o laboratório os lista (RF-11). */
export const CODIGOS_CATEGORIA = Object.keys(CATEGORIAS_PRODUTO) as CodigoCategoria[];

/**
 * Código de categoria do produto. Como no Android (`documentSnapshotToProduto`),
 * código ausente ou desconhecido vale "IND".
 */
export function codigoDaCategoria(codigo: unknown): CodigoCategoria {
  return typeof codigo === "string" && Object.hasOwn(CATEGORIAS_PRODUTO, codigo)
    ? (codigo as CodigoCategoria)
    : "IND";
}

/**
 * Unidades de medida aceitas pela web (RF-11). No Android a unidade é texto
 * livre, e o retorno dos usuários apontou a dúvida de a saída ser "1 pote ou
 * 1 g". A web só grava estes valores, e entradas e saídas são sempre na
 * unidade do produto.
 *
 * "U" é a unidade de atividade enzimática (ex.: DNase I, 1000 U), usada nas
 * enzimas; não tem nada a ver com "un", que conta itens.
 */
export const UNIDADES_PRODUTO = ["mg", "g", "kg", "mL", "L", "un", "U"] as const;

export type UnidadeProduto = (typeof UNIDADES_PRODUTO)[number];

/** Grafias livres que o Android pode ter gravado, já em minúsculas. */
const SINONIMOS_UNIDADE: Record<string, UnidadeProduto> = {
  mg: "mg",
  miligrama: "mg",
  miligramas: "mg",
  g: "g",
  gr: "g",
  grama: "g",
  gramas: "g",
  kg: "kg",
  kilo: "kg",
  quilo: "kg",
  quilos: "kg",
  quilograma: "kg",
  quilogramas: "kg",
  ml: "mL",
  mililitro: "mL",
  mililitros: "mL",
  l: "L",
  lt: "L",
  litro: "L",
  litros: "L",
  un: "un",
  und: "un",
  unid: "un",
  unidade: "un",
  unidades: "un",
  // Atividade enzimática ("U" maiúsculo vira "u" na chave em minúsculas).
  u: "U",
};

/**
 * Converte a unidade gravada na unidade padronizada. Devolve `null` quando o
 * texto não é reconhecido (ex.: "pote", gravado pelo Android); a tela então
 * mostra o texto original e pede ao Coordenador que escolha uma unidade.
 */
export function normalizarUnidade(texto: string | null | undefined): UnidadeProduto | null {
  if (!texto) return null;
  const chave = texto.trim().toLowerCase().replace(/\.$/, "");
  return SINONIMOS_UNIDADE[chave] ?? null;
}

export interface Produto {
  id?: string;
  nome: string;
  codigo: string;
  /** Rótulo da categoria, derivado do código e gravado desnormalizado. */
  categoria: string;
  /** O Android grava aqui o mesmo valor de `categoria`. Preservado por compatibilidade. */
  tipo: string;
  cor: string;
  hexColor: string;
  /** Aceita fração — no Android é `double`. */
  quantidade: number;
  /**
   * Unidade da quantidade, como está gravada. A web grava só valores de
   * {@link UNIDADES_PRODUTO}; produtos do Android podem ter texto livre, lido
   * com {@link normalizarUnidade}.
   */
  unidade: string;
  /** `null` quando não se aplica. */
  validade: Date | null;
  observacoes: string;
  /**
   * Nível mínimo de estoque (RF-12 — "alertas para produtos com estoque abaixo
   * do mínimo"). Campo NOVO: no Android o alerta era apenas por validade.
   * Ausente significa "sem mínimo definido", e nenhum alerta é emitido.
   */
  quantidadeMinima?: number;
}

/**
 * Dados que o usuário informa ao cadastrar ou editar (RF-11). A quantidade
 * fica de fora: depois do cadastro ela só muda por entradas e saídas, para o
 * total não ser sobrescrito por quem editou com a tela desatualizada.
 */
export interface DadosProduto {
  nome: string;
  codigo: CodigoCategoria;
  unidade: UnidadeProduto;
  validade: Date | null;
  observacoes: string;
  quantidadeMinima?: number;
}

/** No cadastro, informa-se também a quantidade inicial. */
export type NovoProduto = DadosProduto & { quantidade: number };

/**
 * Lê a quantidade digitada, com vírgula ou ponto decimal (o Android só aceitava
 * ponto). Devolve `null` se o texto não for um número.
 */
export function lerQuantidade(texto: string): number | null {
  const limpo = texto.trim().replace(",", ".");
  if (!/^(\d+\.?\d*|\.\d+)$/.test(limpo)) return null;
  const valor = Number(limpo);
  return Number.isFinite(valor) ? valor : null;
}

/**
 * Arredonda a quantidade para 6 casas, o que basta para mg e mL. Sem isso,
 * somar 0,1 + 0,2 gravaria 0,30000000000000004 no banco.
 */
export function arredondarQuantidade(valor: number): number {
  const escalado = valor * 1e6;
  // Acima de ~1e302 a multiplicação estoura para Infinity; números desse
  // tamanho já não têm casas decimais a arredondar.
  if (!Number.isFinite(escalado)) return valor;
  return Math.round(escalado) / 1e6;
}

/** Dias de antecedência para alertar sobre validade próxima (RF-12). */
export const DIAS_ALERTA_VALIDADE = 30;

/** Verdadeiro se o estoque está abaixo do mínimo configurado (RF-12). */
export function abaixoDoMinimo(produto: Produto): boolean {
  if (produto.quantidadeMinima === undefined) return false;
  return produto.quantidade < produto.quantidadeMinima;
}

/** Verdadeiro se a validade vence dentro do período informado (RF-12). */
export function validadeProxima(
  produto: Produto,
  dias: number = DIAS_ALERTA_VALIDADE,
  agora: Date = new Date(),
): boolean {
  // Conta em dias do calendário, como os selos da tela, para o alerta e o
  // "vence em N dias" nunca discordarem.
  const restantes = diasParaVencer(produto, agora);
  return restantes !== null && restantes <= dias;
}

/**
 * Dias do calendário do laboratório até a validade: 0 no próprio dia,
 * negativo depois dela, `null` sem validade. O Android grava a validade como
 * meia-noite do dia; o produto vale até o fim desse dia.
 */
export function diasParaVencer(produto: Produto, agora: Date = new Date()): number | null {
  if (!produto.validade) return null;
  const meiaNoite = (d: Date) => instanteNoLaboratorio(dataNoLaboratorio(d))!.getTime();
  return Math.round((meiaNoite(produto.validade) - meiaNoite(agora)) / (24 * 60 * 60 * 1000));
}

/** Verdadeiro se o dia da validade já passou. */
export function vencido(produto: Produto, agora: Date = new Date()): boolean {
  const dias = diasParaVencer(produto, agora);
  return dias !== null && dias < 0;
}

/** Verdadeiro se o produto tem algum alerta de estoque ou de validade (RF-12). */
export function temAlerta(
  produto: Produto,
  dias: number = DIAS_ALERTA_VALIDADE,
  agora: Date = new Date(),
): boolean {
  return abaixoDoMinimo(produto) || validadeProxima(produto, dias, agora);
}

/** Verdadeiro se o produto pode ter saída registrada — exige quantidade positiva. */
export function podeRegistrarSaida(produto: Produto): boolean {
  return produto.quantidade > 0;
}

/**
 * Filtra pelo nome, sem diferenciar maiúsculas nem acentos, e pela categoria
 * (RF-11). Como nos equipamentos, a filtragem é em memória: o Firestore não faz
 * busca textual parcial, e o inventário de um laboratório é pequeno.
 */
export function filtrarProdutos(
  produtos: Produto[],
  termo: string,
  categoria: CodigoCategoria | "TODAS" = "TODAS",
): Produto[] {
  const normalizar = (texto: string) =>
    texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const busca = normalizar(termo.trim());
  return produtos.filter(
    (p) =>
      (categoria === "TODAS" || p.codigo === categoria) &&
      (!busca || normalizar(p.nome).includes(busca)),
  );
}

/**
 * Linhas do inventário para exportação (RF-13), nas colunas do CSV do Android
 * (`StockOptionsActivity`) mais o estoque mínimo. A validade vai como
 * `yyyy-MM-dd`, no dia do laboratório, que planilhas reconhecem como data.
 */
export function linhasInventario(produtos: Produto[]): (string | number)[][] {
  return produtos.map((p) => [
    p.nome,
    p.categoria,
    p.tipo,
    p.quantidade,
    p.unidade,
    p.validade ? dataNoLaboratorio(p.validade) : "",
    p.observacoes,
    p.codigo,
    p.cor,
    p.quantidadeMinima ?? "",
  ]);
}
