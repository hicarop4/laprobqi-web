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
