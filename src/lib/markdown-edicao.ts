/**
 * Formatação de markdown para a barra de ícones do editor de avisos (como a
 * do WordPress). Funções puras: recebem o texto e a seleção e devolvem o
 * trecho a substituir e a seleção final, sem tocar no DOM — quem aplica é o
 * componente, de um jeito que preserva o Ctrl+Z do navegador.
 */

export type Formato =
  | "negrito"
  | "italico"
  | "tachado"
  | "codigo"
  | "titulo"
  | "subtitulo"
  | "lista"
  | "numerada"
  | "tarefas"
  | "citacao"
  | "link"
  | "imagem"
  | "blocoCodigo"
  | "linha"
  | "tabela";

/** Troca o trecho `[inicio, fim)` do texto por `insercao` e seleciona `selecao` (no texto novo). */
export interface Edicao {
  inicio: number;
  fim: number;
  insercao: string;
  selecao: [number, number];
}

/** Textos de exemplo usados quando não há nada selecionado. */
export interface Exemplos {
  texto: string;
  link: string;
  imagem: string;
  codigo: string;
  coluna: string;
}

const MARCAS: Partial<Record<Formato, string>> = {
  negrito: "**",
  italico: "_",
  tachado: "~~",
  codigo: "`",
};

const PREFIXOS: Partial<Record<Formato, string>> = {
  titulo: "## ",
  subtitulo: "### ",
  lista: "- ",
  tarefas: "- [ ] ",
  citacao: "> ",
};

/** Envolve a seleção com a marca; se já estiver envolvida, desfaz. */
function envolver(texto: string, inicio: number, fim: number, marca: string, exemplo: string): Edicao {
  const selecionado = texto.slice(inicio, fim);
  const n = marca.length;
  // Marca dentro da seleção: "**oi**" selecionado inteiro.
  if (selecionado.length >= 2 * n && selecionado.startsWith(marca) && selecionado.endsWith(marca)) {
    const miolo = selecionado.slice(n, -n);
    return { inicio, fim, insercao: miolo, selecao: [inicio, inicio + miolo.length] };
  }
  // Marca em volta da seleção: só "oi" selecionado em "**oi**".
  if (texto.slice(inicio - n, inicio) === marca && texto.slice(fim, fim + n) === marca) {
    return { inicio: inicio - n, fim: fim + n, insercao: selecionado, selecao: [inicio - n, fim - n] };
  }
  const miolo = selecionado || exemplo;
  return {
    inicio,
    fim,
    insercao: `${marca}${miolo}${marca}`,
    selecao: [inicio + n, inicio + n + miolo.length],
  };
}

/** Linhas inteiras que a seleção toca. */
function linhasDaSelecao(texto: string, inicio: number, fim: number) {
  const comeco = texto.lastIndexOf("\n", inicio - 1) + 1;
  // Seleção que termina logo depois de uma quebra não inclui a linha seguinte.
  const ultimo = fim > inicio && texto[fim - 1] === "\n" ? fim - 1 : fim;
  const quebra = texto.indexOf("\n", ultimo);
  const final = quebra === -1 ? texto.length : quebra;
  return { comeco, final, linhas: texto.slice(comeco, final).split("\n") };
}

/** Põe (ou tira, se todas as linhas já têm) um prefixo em cada linha. */
function prefixar(texto: string, inicio: number, fim: number, formato: Formato): Edicao {
  const { comeco, final, linhas } = linhasDaSelecao(texto, inicio, fim);
  const numerada = formato === "numerada";
  const prefixo = PREFIXOS[formato] ?? "";
  const padrao = numerada ? /^\d+\. / : null;
  const tem = (linha: string) => (padrao ? padrao.test(linha) : linha.startsWith(prefixo));
  const remover = linhas.every(tem);
  const novas = linhas.map((linha, i) => {
    if (remover) return padrao ? linha.replace(padrao, "") : linha.slice(prefixo.length);
    // Títulos trocam de nível em vez de acumular "## ### ".
    const limpa = formato === "titulo" || formato === "subtitulo" ? linha.replace(/^#{1,6} /, "") : linha;
    return `${numerada ? `${i + 1}. ` : prefixo}${limpa}`;
  });
  const insercao = novas.join("\n");
  return { inicio: comeco, fim: final, insercao, selecao: [comeco, comeco + insercao.length] };
}

/** Garante que um bloco (tabela, linha, código) fique em parágrafo próprio. */
function emBloco(texto: string, inicio: number, fim: number, bloco: string, selecaoNoBloco: [number, number]): Edicao {
  const antes = texto.slice(0, inicio);
  const depois = texto.slice(fim);
  const abre = antes === "" || antes.endsWith("\n\n") ? "" : antes.endsWith("\n") ? "\n" : "\n\n";
  const fecha = depois === "" || depois.startsWith("\n\n") ? "" : depois.startsWith("\n") ? "\n" : "\n\n";
  const base = inicio + abre.length;
  return {
    inicio,
    fim,
    insercao: `${abre}${bloco}${fecha}`,
    selecao: [base + selecaoNoBloco[0], base + selecaoNoBloco[1]],
  };
}

/**
 * Aplica um formato ao texto na seleção `[inicio, fim)`. Sem seleção, insere
 * um exemplo já selecionado, pronto para ser digitado por cima.
 */
export function aplicarFormato(
  texto: string,
  inicio: number,
  fim: number,
  formato: Formato,
  exemplos: Exemplos,
  /** Legenda (ou texto do link) e endereço digitados no mini-popup, se houver. */
  dados: { rotulo?: string; url?: string } = {},
): Edicao {
  const selecionado = texto.slice(inicio, fim);
  const marca = MARCAS[formato];
  if (marca) return envolver(texto, inicio, fim, marca, exemplos.texto);

  switch (formato) {
    case "link":
    case "imagem": {
      const abre = formato === "imagem" ? "![" : "[";
      // Campo vazio usa o padrão: o texto selecionado vira o texto do link (a
      // imagem entra depois dele, sem apagá-lo), senão o exemplo; e o "https://".
      const rotulo =
        dados.rotulo?.trim() ||
        (formato === "link" ? selecionado : "") ||
        (formato === "imagem" ? exemplos.imagem : exemplos.link);
      const informada = dados.url?.trim();
      const url = informada || "https://";
      const insercao = `${abre}${rotulo}](${url})`;
      // Imagem fica em parágrafo próprio, como no editor visual.
      if (formato === "imagem") {
        const inicioUrl = abre.length + rotulo.length + 2;
        return emBloco(
          texto,
          fim,
          fim,
          insercao,
          informada ? [insercao.length, insercao.length] : [inicioUrl, inicioUrl + url.length],
        );
      }
      if (informada) {
        // Endereço já informado: o cursor vai para depois do que foi inserido.
        const final = inicio + insercao.length;
        return { inicio, fim, insercao, selecao: [final, final] };
      }
      // Sem endereço, seleciona o "https://" para a pessoa colar por cima.
      const comecoUrl = inicio + abre.length + rotulo.length + 2;
      return { inicio, fim, insercao, selecao: [comecoUrl, comecoUrl + url.length] };
    }
    case "blocoCodigo": {
      const codigo = selecionado || exemplos.codigo;
      return emBloco(texto, inicio, fim, "```\n" + codigo + "\n```", [4, 4 + codigo.length]);
    }
    case "linha":
      return emBloco(texto, fim, fim, "---", [3, 3]);
    case "tabela": {
      const c = exemplos.coluna;
      const tabela = `| ${c} 1 | ${c} 2 |\n| --- | --- |\n|  |  |`;
      return emBloco(texto, fim, fim, tabela, [2, 2 + c.length + 2]);
    }
    default:
      return prefixar(texto, inicio, fim, formato);
  }
}

/** Atalhos de teclado (com Ctrl ou Cmd), como nos editores de texto. */
export const ATALHOS: Record<string, Formato> = {
  b: "negrito",
  i: "italico",
  k: "link",
};

/** Aplica a edição a uma string (para testes e para o caso sem `execCommand`). */
export function aplicarEdicao(texto: string, edicao: Edicao): string {
  return texto.slice(0, edicao.inicio) + edicao.insercao + texto.slice(edicao.fim);
}
