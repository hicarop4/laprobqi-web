/**
 * Confirmação de sessão para o cliente (RNF-03). Não faz nada sozinha: o
 * middleware roda antes e só deixa a requisição chegar aqui se o cookie
 * `sessao` tiver um ID token válido. Chegar aqui é a resposta.
 *
 * A tela de login usa esta rota antes de redirecionar, para não entrar em
 * loop quando o navegador acha que há sessão e o servidor discorda.
 */
export const dynamic = "force-dynamic";

export function GET() {
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
