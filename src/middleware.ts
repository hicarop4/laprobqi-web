import { NextResponse, type NextRequest } from "next/server";

/**
 * Middleware de proteção de rotas (RNF-03 — rotas protegidas verificadas no
 * servidor). Intercepta as rotas do grupo autenticado antes da renderização.
 *
 * A verificação definitiva dependerá de um cookie de sessão emitido após o
 * login no Firebase Authentication. Enquanto a sessão server-side não está
 * integrada, o esqueleto abaixo mostra o ponto exato onde o redirecionamento
 * para /login deve ocorrer.
 */
const ROTAS_PROTEGIDAS = ["/equipamentos", "/reservas", "/estoque", "/presencas"];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const protegida = ROTAS_PROTEGIDAS.some((rota) => pathname.startsWith(rota));
  if (!protegida) return NextResponse.next();

  const sessao = request.cookies.get("sessao")?.value;
  if (!sessao) {
    // TODO: reativar quando a sessão server-side estiver integrada ao Firebase Auth.
    // const url = request.nextUrl.clone();
    // url.pathname = "/login";
    // return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/equipamentos/:path*", "/reservas/:path*", "/estoque/:path*", "/presencas/:path*"],
};
