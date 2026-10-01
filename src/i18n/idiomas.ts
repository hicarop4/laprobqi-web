/**
 * Idiomas da interface (RNF-10 — Português do Brasil e Inglês). Fica separado
 * de `request.ts` porque é importado também por Client Components, e
 * `request.ts` depende de APIs exclusivas do servidor.
 */
export const IDIOMAS = ["pt-BR", "en"] as const;
export type Idioma = (typeof IDIOMAS)[number];

export const IDIOMA_PADRAO: Idioma = "pt-BR";

/** Nome do cookie que o next-intl usa por convenção para o locale. */
export const COOKIE_IDIOMA = "NEXT_LOCALE";

export function ehIdioma(valor: unknown): valor is Idioma {
  return typeof valor === "string" && (IDIOMAS as readonly string[]).includes(valor);
}

/**
 * Grava o idioma escolhido no navegador. Na requisição seguinte o servidor lê
 * o cookie e renderiza as mensagens nesse idioma — combinado com
 * `router.refresh()`, a troca acontece sem recarregar a página (RNF-10).
 */
export function gravarCookieIdioma(idioma: Idioma): void {
  const umAno = 60 * 60 * 24 * 365;
  document.cookie = `${COOKIE_IDIOMA}=${idioma}; Path=/; Max-Age=${umAno}; SameSite=Lax`;
}
