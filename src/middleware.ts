import { NextResponse, type NextRequest } from "next/server";

import { COOKIE_SESSAO } from "@/lib/sessao";
import { ROTA_INICIAL, ROTA_LOGIN, destinoSeguro } from "@/lib/redirecionamento";
import { verificarTokenFirebase } from "@/lib/token-firebase";
import { ROTA_DEFINIR_SENHA } from "@/lib/link-senha";

/**
 * Proteção de rotas no servidor (RNF-02). Roda antes de qualquer página ser
 * renderizada e valida o ID token do Firebase guardado no cookie `sessao`.
 *
 * A política é "negar por padrão": toda rota é protegida, exceto as listadas
 * abaixo. Assim um módulo novo nasce protegido sem ninguém lembrar de
 * cadastrá-lo aqui.
 *
 * O middleware só sabe SE há alguém autenticado, não QUEM é Aluno ou
 * Coordenador — o perfil fica no Firestore, fora do token. As telas de
 * Coordenador são barradas no cliente (`GuardaRota`) e, de fato, pelas Security
 * Rules (RNF-03).
 */
// `/definir-senha` é aberta por quem ainda não tem senha (link do e-mail).
const ROTAS_PUBLICAS = new Set([ROTA_DEFINIR_SENHA]);
const ROTA_RAIZ = "/";
const PREFIXO_API = "/api/";

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (ROTAS_PUBLICAS.has(pathname)) return NextResponse.next();

  const token = request.cookies.get(COOKIE_SESSAO)?.value;
  const sessao = token
    ? await verificarTokenFirebase(token, process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID)
    : null;

  // A raiz não tem tela própria: leva direto ao início, ou ao login sem sessão.
  // O login, por sua vez, renova sozinho a sessão de quem já entrou antes
  // (o Firebase guarda o usuário no navegador), então quem volta depois de
  // dias também cai no início sem digitar nada.
  if (pathname === ROTA_RAIZ) {
    return NextResponse.redirect(new URL(sessao ? ROTA_INICIAL : ROTA_LOGIN, request.url));
  }

  // Quem já está autenticado não precisa ver o login.
  if (pathname === ROTA_LOGIN) {
    if (!sessao) return NextResponse.next();
    const destino = destinoSeguro(request.nextUrl.searchParams.get("next"));
    return NextResponse.redirect(new URL(destino, request.url));
  }

  if (sessao) return NextResponse.next();

  // Rotas de API respondem 401 em vez de redirecionar: quem chama é código,
  // não uma pessoa, e precisa distinguir "sem sessão" de uma página de login.
  if (pathname.startsWith(PREFIXO_API)) {
    return NextResponse.json({ erro: "sessao-invalida" }, { status: 401 });
  }

  // Sem sessão válida: manda para o login lembrando onde a pessoa queria ir.
  // Se o token apenas expirou, o login renova a sessão sozinho (o Firebase
  // mantém o usuário no navegador, RF-01) e devolve a pessoa para cá.
  const url = new URL(ROTA_LOGIN, request.url);
  if (pathname !== ROTA_INICIAL) url.searchParams.set("next", pathname + search);
  const resposta = NextResponse.redirect(url);
  if (token) resposta.cookies.delete(COOKIE_SESSAO);
  return resposta;
}

export const config = {
  // Tudo, menos os arquivos do próprio Next e os estáticos de `public/`
  // (qualquer caminho com extensão, como /logo-desktop.png).
  matcher: ["/((?!_next/static|_next/image|.*\\..*).*)"],
};
