/** Esquemas aceitos em links gravados no banco (POPs, pasta de documentos). */
const ESQUEMAS_PERMITIDOS = new Set(["http:", "https:"]);

/**
 * Devolve o link pronto para um `href` se ele for `http(s)` absoluto, ou
 * `undefined` caso contrário.
 *
 * Links como o POP de um equipamento vêm do banco, gravados por um
 * Coordenador ou pelo app Android. Um `href="javascript:…"` executaria código
 * no navegador de quem abrisse a lista, com acesso ao token de sessão. O
 * React 19 já neutraliza `javascript:`, mas não outros esquemas (`data:`,
 * `vbscript:`), e a defesa não deve depender da versão do React. Por isso todo
 * link vindo de dados passa por aqui antes de virar `href`.
 */
export function urlExternaSegura(valor: unknown): string | undefined {
  if (typeof valor !== "string") return undefined;
  const texto = valor.trim();
  if (!texto) return undefined;
  try {
    const url = new URL(texto);
    return ESQUEMAS_PERMITIDOS.has(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}

const ESQUEMAS_LINK_MARKDOWN = new Set(["http:", "https:", "mailto:"]);

/**
 * Endereço de um link ou imagem escrito em markdown (avisos e comentários),
 * ou `undefined` se recusado. Links aceitam `http(s)` e `mailto`; imagens,
 * só `https` — uma imagem `http` seria bloqueada como conteúdo misto, e
 * `data:` permitiria embutir qualquer coisa. Endereços relativos também são
 * recusados: não há página interna que um aviso precise apontar sem o
 * endereço completo.
 */
export function urlMarkdownSegura(valor: string, tipo: "link" | "imagem"): string | undefined {
  const texto = valor.trim();
  if (!texto) return undefined;
  try {
    const url = new URL(texto);
    if (tipo === "imagem") return url.protocol === "https:" ? url.href : undefined;
    return ESQUEMAS_LINK_MARKDOWN.has(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}
