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

/** Rota que só responde 204 se o middleware aceitou o cookie. */
export const ROTA_VERIFICACAO_SESSAO = "/api/sessao";

/**
 * Validade do cookie: a mesma do ID token (1 h). É um valor fixo de propósito.
 * Calcular a partir do `exp` do token usaria o relógio do computador, e numa
 * máquina com o relógio adiantado o resultado seria zero — o cookie nunca
 * chegaria a ser gravado. Quem confere se o token venceu é o servidor.
 */
const VALIDADE_SEGUNDOS = 60 * 60;

export function gravarCookieSessao(token: string): void {
  const seguro = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${COOKIE_SESSAO}=${token}; Path=/; Max-Age=${VALIDADE_SEGUNDOS}; SameSite=Lax${seguro}`;
}

export function apagarCookieSessao(): void {
  document.cookie = `${COOKIE_SESSAO}=; Path=/; Max-Age=0; SameSite=Lax`;
}

/**
 * Pergunta ao servidor se o cookie atual é aceito. O cliente sozinho não sabe:
 * o token pode estar válido para o SDK e ser recusado pelo middleware (relógio
 * divergente, chaves do Google inacessíveis, projeto errado no servidor).
 */
export async function sessaoAceitaPeloServidor(): Promise<boolean> {
  try {
    const resposta = await fetch(ROTA_VERIFICACAO_SESSAO, {
      cache: "no-store",
      credentials: "same-origin",
      redirect: "manual",
    });
    return resposta.status === 204;
  } catch {
    return false;
  }
}
