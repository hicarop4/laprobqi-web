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
  const blob = new Blob([String.fromCharCode(0xfeff), conteudo], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = nomeArquivo;
  link.click();
  // Liberado depois do clique: revogar na hora pode cancelar o download.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** O arquivo escolhido é uma planilha do Excel (.xlsx ou .xls), não um CSV. */
export class ArquivoNaoCsvError extends Error {
  constructor() {
    super("O arquivo é uma planilha do Excel, não um CSV.");
    this.name = "ArquivoNaoCsvError";
  }
}

/** O CSV abre aspas que nunca fecham — o resto do arquivo viraria uma célula só. */
export class CsvMalformadoError extends Error {
  constructor(readonly linha: number) {
    super(`Aspas abertas na linha ${linha} e nunca fechadas.`);
    this.name = "CsvMalformadoError";
  }
}

/**
 * Texto de um arquivo CSV. Tenta UTF-8 e, se os bytes não forem UTF-8 válido,
 * lê como Windows-1252 — é assim que o Excel no Windows salva "CSV (separado
 * por vírgulas)", e sem isso "Ácido" chegaria com o acento trocado. Arquivos
 * com BOM de UTF-16 ("Texto Unicode" do Excel) são lidos como UTF-16.
 *
 * @throws {ArquivoNaoCsvError} se os bytes são de uma planilha .xlsx ou .xls.
 */
export function decodificarCsv(bytes: ArrayBuffer): string {
  const b = new Uint8Array(bytes);
  const comeca = (...assinatura: number[]) => assinatura.every((x, i) => b[i] === x);
  // .xlsx é um ZIP ("PK\x03\x04"); .xls, um documento OLE (D0 CF 11 E0).
  if (comeca(0x50, 0x4b, 0x03, 0x04) || comeca(0xd0, 0xcf, 0x11, 0xe0)) {
    throw new ArquivoNaoCsvError();
  }
  if (comeca(0xff, 0xfe)) return new TextDecoder("utf-16le").decode(b);
  if (comeca(0xfe, 0xff)) return new TextDecoder("utf-16be").decode(b);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(b);
  } catch {
    return new TextDecoder("windows-1252").decode(b);
  }
}

/** Verdadeiro se a linha não tem nenhuma célula preenchida. */
export function linhaVazia(linha: string[]): boolean {
  return linha.every((c) => c.trim() === "");
}

const SEPARADORES = [",", ";", "\t"] as const;

/**
 * Separador do arquivo: o que mais aparece, fora de aspas, na primeira linha
 * preenchida (o cabeçalho). Se ela não tem nenhum — planilha de uma coluna só
 * no cabeçalho —, decide pelas linhas seguintes. No empate, vírgula.
 */
function detectarSeparador(conteudo: string): string {
  const linhas = conteudo
    .split(/\r\n|\r|\n/, 50)
    .map((l) => l.replace(/"[^"]*"/g, ""))
    .filter((l) => l.trim() !== "");
  const contar = (texto: string, c: string) => texto.split(c).length - 1;
  const escolher = (texto: string) =>
    SEPARADORES.reduce((melhor, c) => (contar(texto, c) > contar(texto, melhor) ? c : melhor));
  const cabecalho = linhas[0] ?? "";
  if (SEPARADORES.some((c) => contar(cabecalho, c) > 0)) return escolher(cabecalho);
  return escolher(linhas.slice(1, 6).join("\n"));
}

/**
 * Lê um CSV (RFC 4180) em linhas de células. O separador é escolhido entre
 * vírgula, ponto e vírgula (o Excel em português salva com ";") e tabulação;
 * aceita aspas, quebras de linha dentro de aspas, CRLF, CR e BOM. Aspas só
 * abrem uma célula no começo dela: `Tubo 5" x 10` é lido como está. Linhas
 * vazias são mantidas, para a posição de cada uma bater com a linha da
 * planilha — quem lê as ignora com {@link linhaVazia}.
 *
 * @throws {CsvMalformadoError} se umas aspas abertas nunca fecham.
 */
export function lerCsv(texto: string): string[][] {
  const conteudo = texto.startsWith(String.fromCharCode(0xfeff)) ? texto.slice(1) : texto;
  const separador = detectarSeparador(conteudo);

  const linhas: string[][] = [];
  let linha: string[] = [];
  let celula = "";
  let entreAspas = false;
  let celulaComAspas = false;
  let linhaDasAspas = 0;
  for (let i = 0; i < conteudo.length; i++) {
    const c = conteudo[i]!;
    if (entreAspas) {
      if (c === '"' && conteudo[i + 1] === '"') {
        celula += '"';
        i++;
      } else if (c === '"') {
        entreAspas = false;
      } else {
        celula += c;
      }
    } else if (c === '"' && celula === "" && !celulaComAspas) {
      entreAspas = true;
      celulaComAspas = true;
      linhaDasAspas = linhas.length + 1;
    } else if (c === separador) {
      linha.push(celula);
      celula = "";
      celulaComAspas = false;
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && conteudo[i + 1] === "\n") i++;
      linha.push(celula);
      linhas.push(linha);
      linha = [];
      celula = "";
      celulaComAspas = false;
    } else {
      celula += c;
    }
  }
  if (entreAspas) throw new CsvMalformadoError(linhaDasAspas);
  linha.push(celula);
  linhas.push(linha);
  // A quebra de linha no fim do arquivo não é uma linha da planilha.
  while (linhas.length > 0 && linhaVazia(linhas[linhas.length - 1]!)) linhas.pop();
  return linhas;
}
