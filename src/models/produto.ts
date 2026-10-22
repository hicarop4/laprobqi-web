/**
 * CAMADA DE DOMÍNIO — entidade Produto (coleção Firestore `produtos`).
 * Estoque de reagentes. Espelha o `Produto` do app Android, acrescido do
 * estoque mínimo exigido pelo RF-12.
 */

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

/**
 * Unidades de medida aceitas pela web (RF-11). No Android a unidade é texto
 * livre, e o retorno dos usuários apontou a dúvida de a saída ser "1 pote ou
 * 1 g". A web só grava estes valores, e entradas e saídas são sempre na
 * unidade do produto.
 */
export const UNIDADES_PRODUTO = ["mg", "g", "kg", "mL", "L", "un"] as const;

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
  if (!produto.validade) return false;
  const limite = new Date(agora);
  limite.setDate(limite.getDate() + dias);
  return produto.validade <= limite;
}

/** Verdadeiro se o produto pode ter saída registrada — exige quantidade positiva. */
export function podeRegistrarSaida(produto: Produto): boolean {
  return produto.quantidade > 0;
}
