/**
 * CAMADA DE DOMÍNIO — importação de estoque e de equipamentos por CSV, na
 * área de Gestão do Coordenador. Transforma a planilha num plano linha a
 * linha (criar, atualizar, igual ou erro), que a tela mostra antes de gravar.
 *
 * As colunas são reconhecidas pelo cabeçalho, sem diferenciar maiúsculas nem
 * acentos, em português ou inglês — as mesmas do "Exportar CSV", para o fluxo
 * exportar → editar na planilha → importar funcionar sem ajustes.
 */

import { instanteNoLaboratorio, dataNoLaboratorio } from "@/models/fuso-laboratorio";
import {
  CATEGORIAS_PRODUTO,
  CODIGOS_CATEGORIA,
  lerQuantidade,
  normalizarUnidade,
  type CodigoCategoria,
  type NovoProduto,
  type Produto,
} from "@/models/produto";
import type { DadosEquipamento, Equipamento } from "@/models/equipamento";
import { urlExternaSegura } from "@/lib/url-segura";
import { linhaVazia } from "@/lib/csv";

export type SituacaoLinha = "novo" | "atualizar" | "igual" | "erro";

export type ErroLinha =
  | "sem-nome"
  | "unidade-invalida"
  | "quantidade-invalida"
  | "minimo-invalido"
  | "validade-invalida"
  | "pop-invalido"
  | "repetido";

export interface LinhaPlano<T> {
  /** Número da linha na planilha (o cabeçalho é a linha 1). */
  linha: number;
  nome: string;
  situacao: SituacaoLinha;
  /** Dados a gravar, quando a linha não tem erro. */
  dados?: T;
  /** Item existente que a linha atualiza. */
  alvoId?: string;
  /** Campos que mudam numa atualização. */
  mudancas?: string[];
  erro?: ErroLinha;
}

export type PlanoImportacao<T> =
  { ok: true; linhas: LinhaPlano<T>[] } | { ok: false; erro: "vazio" | "sem-coluna-nome" };

/** Texto comparável: sem acentos, minúsculo, espaços simples. */
export function normalizarTexto(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

/** Índice de cada coluna conhecida, pelo primeiro apelido que aparecer no cabeçalho. */
function mapearColunas<C extends string>(
  cabecalho: string[],
  apelidos: Record<C, string[]>,
): Partial<Record<C, number>> {
  const normalizado = cabecalho.map(normalizarTexto);
  const indices: Partial<Record<C, number>> = {};
  for (const [coluna, nomes] of Object.entries(apelidos) as [C, string[]][]) {
    const i = normalizado.findIndex((h) => nomes.includes(h));
    if (i >= 0) indices[coluna] = i;
  }
  return indices;
}

/** Aspas simples que o "Exportar CSV" põe na frente de textos parecidos com fórmula. */
function celula(linha: string[], indice: number | undefined): string | undefined {
  if (indice === undefined) return undefined;
  const valor = (linha[indice] ?? "").trim();
  return /^'[=+\-@]/.test(valor) ? valor.slice(1) : valor;
}

/**
 * Cabeçalho (primeira linha preenchida) e linhas de dados não vazias, cada
 * uma com o número que tem na planilha. `null` se não há dados.
 */
function separarCabecalho(
  tabela: string[][],
): { cabecalho: string[]; corpo: { linha: number; l: string[] }[] } | null {
  const inicio = tabela.findIndex((l) => !linhaVazia(l));
  if (inicio < 0) return null;
  const corpo = tabela
    .map((l, i) => ({ linha: i + 1, l }))
    .slice(inicio + 1)
    .filter(({ l }) => !linhaVazia(l));
  return corpo.length > 0 ? { cabecalho: tabela[inicio]!, corpo } : null;
}

// ---------------------------------------------------------------------------
// Estoque
// ---------------------------------------------------------------------------

const COLUNAS_PRODUTO = {
  nome: ["nome", "name", "produto", "product"],
  codigo: ["codigo", "code"],
  categoria: ["categoria", "category"],
  quantidade: ["quantidade", "quantity", "qtd"],
  unidade: ["unidade", "unit"],
  validade: ["validade", "expiry", "expiration", "vencimento"],
  observacoes: ["observacoes", "observacao", "notes", "obs"],
  minimo: ["estoque minimo", "minimo", "minimum stock", "minimum", "quantidade minima"],
};

/**
 * Código da categoria pela coluna Código ou pela Categoria (código ou nome).
 * `null` quando nenhuma das duas é reconhecida — vazia ou escrita de outro
 * jeito, como "Sugars".
 */
function codigoDaLinha(codigo?: string, categoria?: string): CodigoCategoria | null {
  for (const texto of [codigo, categoria]) {
    if (!texto) continue;
    const maiusculo = texto.trim().toUpperCase();
    if ((CODIGOS_CATEGORIA as string[]).includes(maiusculo)) return maiusculo as CodigoCategoria;
    const nome = normalizarTexto(texto);
    const achado = CODIGOS_CATEGORIA.find(
      (c) => normalizarTexto(CATEGORIAS_PRODUTO[c].rotulo) === nome,
    );
    if (achado) return achado;
  }
  return null;
}

/**
 * Validade em `aaaa-mm-dd` (a do "Exportar CSV") ou `dd/mm/aaaa` — também com
 * "-" ou "." —, com ou sem a hora que o Excel às vezes acrescenta; vazia é
 * "sem validade". `01/02/2026` é 1º de fevereiro: datas no formato americano
 * (`12/31/2026`) são recusadas, e não lidas trocadas.
 */
function lerValidade(texto: string): Date | null | "invalida" {
  if (!texto) return null;
  const hora = "(?:[ T]\\d{1,2}:\\d{2}(?::\\d{2})?)?";
  const br = texto.match(new RegExp(`^(\\d{1,2})[/.-](\\d{1,2})[/.-](\\d{4})${hora}$`));
  const iso = texto.match(new RegExp(`^(\\d{4})-(\\d{2})-(\\d{2})${hora}$`));
  if (!br && !iso) return "invalida";
  const dia = br
    ? `${br[3]}-${br[2]!.padStart(2, "0")}-${br[1]!.padStart(2, "0")}`
    : `${iso![1]}-${iso![2]}-${iso![3]}`;
  const data = instanteNoLaboratorio(dia);
  // O JavaScript aceita 30/02 e o transforma em 02/03; o dia precisa voltar igual.
  return data && dataNoLaboratorio(data) === dia ? data : "invalida";
}

function chaveProduto(nome: string, codigo: string): string {
  return `${normalizarTexto(nome)}|${codigo}`;
}

/**
 * Plano de importação do estoque. Uma linha com o mesmo nome e categoria de
 * um produto existente o atualiza — inclusive a quantidade, que vale como
 * ajuste de inventário —; as demais criam produtos. Colunas ausentes mantêm o
 * valor atual na atualização e usam o padrão na criação.
 */
export function planejarImportacaoProdutos(
  tabela: string[][],
  existentes: Produto[],
): PlanoImportacao<NovoProduto> {
  const partes = separarCabecalho(tabela);
  if (!partes) return { ok: false, erro: "vazio" };
  const col = mapearColunas(partes.cabecalho, COLUNAS_PRODUTO);
  if (col.nome === undefined) return { ok: false, erro: "sem-coluna-nome" };

  const porChave = new Map(existentes.map((p) => [chaveProduto(p.nome, p.codigo), p]));
  const vistos = new Set<string>();

  const linhas = partes.corpo.map(({ linha, l }): LinhaPlano<NovoProduto> => {
    const nome = celula(l, col.nome) ?? "";
    const falha = (erro: ErroLinha): LinhaPlano<NovoProduto> => ({
      linha,
      nome,
      situacao: "erro",
      erro,
    });
    if (!nome) return falha("sem-nome");

    // Categoria não reconhecida: atualiza o produto de mesmo nome, se houver
    // um só; senão o produto novo entra como não classificado (IND).
    const reconhecido = codigoDaLinha(celula(l, col.codigo), celula(l, col.categoria));
    const mesmoNome = existentes.filter((p) => normalizarTexto(p.nome) === normalizarTexto(nome));
    const codigo =
      reconhecido ?? (mesmoNome.length === 1 ? (mesmoNome[0]!.codigo as CodigoCategoria) : "IND");
    const chave = chaveProduto(nome, codigo);
    if (vistos.has(chave)) return falha("repetido");
    vistos.add(chave);
    const atual = porChave.get(chave);

    // A unidade é obrigatória: vazia, o produto existente mantém a dele.
    const textoUnidade = celula(l, col.unidade);
    const unidade = normalizarUnidade(textoUnidade || atual?.unidade);
    if (!unidade) return falha("unidade-invalida");

    const textoQuantidade = celula(l, col.quantidade);
    // Sem quantidade, o produto existente mantém a dele e o novo começa em 0.
    const quantidade =
      textoQuantidade === undefined || textoQuantidade === ""
        ? (atual?.quantidade ?? 0)
        : lerQuantidade(textoQuantidade);
    if (quantidade === null) return falha("quantidade-invalida");

    const textoValidade = celula(l, col.validade);
    const validade =
      textoValidade === undefined ? (atual?.validade ?? null) : lerValidade(textoValidade);
    if (validade === "invalida") return falha("validade-invalida");

    const textoMinimo = celula(l, col.minimo);
    let quantidadeMinima: number | undefined;
    if (textoMinimo === undefined) quantidadeMinima = atual?.quantidadeMinima;
    else if (textoMinimo !== "") {
      const minimo = lerQuantidade(textoMinimo);
      if (minimo === null) return falha("minimo-invalido");
      quantidadeMinima = minimo;
    }

    const dados: NovoProduto = {
      nome,
      codigo,
      unidade,
      quantidade,
      validade,
      observacoes: celula(l, col.observacoes) ?? atual?.observacoes ?? "",
      ...(quantidadeMinima !== undefined && { quantidadeMinima }),
    };
    if (!atual) return { linha, nome, situacao: "novo", dados };

    const dia = (d: Date | null) => (d ? dataNoLaboratorio(d) : "");
    const mudancas = [
      atual.nome !== dados.nome && "nome",
      atual.unidade !== dados.unidade && "unidade",
      atual.quantidade !== dados.quantidade && "quantidade",
      dia(atual.validade) !== dia(dados.validade) && "validade",
      atual.observacoes !== dados.observacoes && "observacoes",
      atual.quantidadeMinima !== dados.quantidadeMinima && "minimo",
    ].filter((m): m is string => Boolean(m));
    return {
      linha,
      nome,
      situacao: mudancas.length > 0 ? "atualizar" : "igual",
      dados,
      alvoId: atual.id,
      mudancas,
    };
  });
  return { ok: true, linhas };
}

// ---------------------------------------------------------------------------
// Equipamentos
// ---------------------------------------------------------------------------

const COLUNAS_EQUIPAMENTO = {
  nome: ["nome", "name", "equipamento", "equipment"],
  descricao: ["descricao", "description", "descrição"],
  pop: ["pop", "link do pop", "link pop", "sop", "sop link", "link"],
};

/**
 * Plano de importação de equipamentos. Uma linha com o nome de um equipamento
 * existente atualiza descrição e POP; as demais criam equipamentos novos,
 * disponíveis e fora de manutenção.
 */
export function planejarImportacaoEquipamentos(
  tabela: string[][],
  existentes: Equipamento[],
): PlanoImportacao<DadosEquipamento> {
  const partes = separarCabecalho(tabela);
  if (!partes) return { ok: false, erro: "vazio" };
  const col = mapearColunas(partes.cabecalho, COLUNAS_EQUIPAMENTO);
  if (col.nome === undefined) return { ok: false, erro: "sem-coluna-nome" };

  const porNome = new Map(existentes.map((e) => [normalizarTexto(e.nome), e]));
  const vistos = new Set<string>();

  const linhas = partes.corpo.map(({ linha, l }): LinhaPlano<DadosEquipamento> => {
    const nome = celula(l, col.nome) ?? "";
    const falha = (erro: ErroLinha): LinhaPlano<DadosEquipamento> => ({
      linha,
      nome,
      situacao: "erro",
      erro,
    });
    if (!nome) return falha("sem-nome");
    const chave = normalizarTexto(nome);
    if (vistos.has(chave)) return falha("repetido");
    vistos.add(chave);
    const atual = porNome.get(chave);

    const textoPop = celula(l, col.pop);
    const linkPop = textoPop === undefined ? atual?.linkPop : textoPop || undefined;
    if (linkPop && !urlExternaSegura(linkPop)) return falha("pop-invalido");

    const dados: DadosEquipamento = {
      nome,
      descricao: celula(l, col.descricao) ?? atual?.descricao ?? "",
      ...(linkPop && { linkPop }),
    };
    if (!atual) return { linha, nome, situacao: "novo", dados };

    const mudancas = [
      atual.nome !== dados.nome && "nome",
      atual.descricao !== dados.descricao && "descricao",
      (atual.linkPop ?? "") !== (dados.linkPop ?? "") && "pop",
    ].filter((m): m is string => Boolean(m));
    return {
      linha,
      nome,
      situacao: mudancas.length > 0 ? "atualizar" : "igual",
      dados,
      alvoId: atual.id,
      mudancas,
    };
  });
  return { ok: true, linhas };
}
