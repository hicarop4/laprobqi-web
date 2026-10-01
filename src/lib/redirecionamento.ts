/** Rota aberta depois do login quando não há destino a retomar. */
export const ROTA_INICIAL = "/inicio";

/** Tela de login, para onde o middleware manda quem está sem sessão. */
export const ROTA_LOGIN = "/login";

/** Origem fictícia: só serve para o parser de URL resolver caminhos relativos. */
const ORIGEM_INTERNA = "http://laprobqi.invalid";

/**
 * Caracteres de controle. O parser de URL do navegador descarta TAB e quebras
 * de linha, então `/<TAB>/site` vira `//site` — um endereço externo que passa
 * por qualquer checagem que olhe só o começo do texto.
 */
const CONTROLE = /[\u0000-\u001F\u007F]/;

/**
 * Valida o parâmetro `next` que o middleware anexa ao mandar para o login.
 * Só aceita caminhos internos: sem isso, um link como
 * `/login?next=https://site-falso` levaria o usuário para fora do sistema logo
 * depois de autenticar (open redirect).
 *
 * A decisão final é do próprio parser de URL: o destino é resolvido contra
 * uma origem fixa e recusado se sair dela. Devolve o caminho já normalizado,
 * que é o que de fato será aberto.
 */
export function destinoSeguro(next: string | null | undefined): string {
  if (!next || CONTROLE.test(next) || !next.startsWith("/")) return ROTA_INICIAL;
  if (next.startsWith("//") || next.startsWith("/\\")) return ROTA_INICIAL;

  let url: URL;
  try {
    url = new URL(next, ORIGEM_INTERNA);
  } catch {
    return ROTA_INICIAL;
  }
  if (url.origin !== ORIGEM_INTERNA) return ROTA_INICIAL;
  if (url.pathname === ROTA_LOGIN || url.pathname === `${ROTA_LOGIN}/`) return ROTA_INICIAL;

  // A normalização pode criar um endereço externo: `/..//site` vira o caminho
  // `//site`, que o navegador lê como outro domínio. Por isso o caminho final
  // é resolvido de novo e precisa continuar na mesma origem.
  const caminho = url.pathname + url.search + url.hash;
  if (new URL(caminho, ORIGEM_INTERNA).origin !== ORIGEM_INTERNA) return ROTA_INICIAL;
  return caminho;
}
