/** Valor de uma célula. Números vão como estão, com ponto decimal. */
export type CelulaCsv = string | number | null | undefined;

/**
 * Começos que o Excel e o Planilhas Google interpretam como fórmula. Um nome
 * de produto como `=HYPERLINK(...)`, gravado por qualquer membro, viraria um
 * link clicável na planilha de quem abrisse o inventário.
 */
const INICIO_DE_FORMULA = /^[=+\-@\t\r]/;

function celula(valor: CelulaCsv): string {
  if (valor === null || valor === undefined) return "";
  if (typeof valor === "number") return String(valor);
  const texto = INICIO_DE_FORMULA.test(valor) ? `'${valor}` : valor;
  return /[",\r\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

/**
 * Monta um CSV (RFC 4180): vírgula como separador, como o CSV do app Android,
 * aspas só quando a célula precisa e quebra de linha CRLF. Usado pelo
 * inventário (RF-13) e pelo relatório de presenças (RF-14).
 */
export function gerarCsv(cabecalho: string[], linhas: CelulaCsv[][]): string {
  return [cabecalho, ...linhas].map((linha) => linha.map(celula).join(",")).join("\r\n");
}

/**
 * Faz o navegador baixar o CSV. O BOM no início faz o Excel abrir o arquivo
 * como UTF-8 — sem ele, os acentos aparecem trocados.
 */
export function baixarCsv(nomeArquivo: string, conteudo: string): void {
  const blob = new Blob(["﻿", conteudo], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = nomeArquivo;
  link.click();
  // Liberado depois do clique: revogar na hora pode cancelar o download.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
