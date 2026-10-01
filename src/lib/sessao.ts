/**
 * Cookie de sessão lido pelo middleware (RNF-03). Guarda o ID token do
 * Firebase Auth — um JWT assinado pelo Google, que o middleware valida sem
 * precisar de conta de serviço (ver `token-firebase.ts`).
 *
 * O cookie não é `HttpOnly` porque quem o grava é o próprio navegador: o SDK do
 * Firebase vive no cliente. Isso não enfraquece a autorização dos dados, que é
 * feita pelas Security Rules sobre o mesmo token (RNF-04); o cookie só decide se
 * o servidor entrega ou não a página.
 */
export const COOKIE_SESSAO = "sessao";

/**
 * Grava o token com a mesma validade dele. O SDK renova o token a cada hora
 * enquanto a aplicação está aberta, e cada renovação regrava o cookie.
 */
export function gravarCookieSessao(token: string, expiraEmMs: number): void {
  const segundos = Math.max(0, Math.floor((expiraEmMs - Date.now()) / 1000));
  const seguro = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${COOKIE_SESSAO}=${token}; Path=/; Max-Age=${segundos}; SameSite=Lax${seguro}`;
}

export function apagarCookieSessao(): void {
  document.cookie = `${COOKIE_SESSAO}=; Path=/; Max-Age=0; SameSite=Lax`;
}
