"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";

import { escutarMudancaAuth } from "@/services/auth.service";
import { useAuthStore } from "@/stores/auth.store";
import { gravarCookieIdioma } from "@/i18n/idiomas";

/**
 * Provider de autenticação (Client Component). Escuta a sessão do Firebase Auth
 * e mantém o store Zustand sincronizado para toda a aplicação. Deve envolver o
 * conteúdo do RootLayout para que o estado de autenticação esteja disponível em
 * todas as rotas.
 *
 * Como envolve toda a árvore, uma exceção aqui derrubaria inclusive as páginas
 * públicas. Por isso a assinatura do listener é protegida: se o Firebase não
 * estiver configurado (RNF-05), o app segue renderizando como não autenticado e
 * cada tela reporta o erro no seu próprio contexto.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const locale = useLocale();
  const usuario = useAuthStore((s) => s.usuario);
  const definirUsuario = useAuthStore((s) => s.definirUsuario);
  const idiomaSincronizado = useRef(false);

  useEffect(() => {
    try {
      return escutarMudancaAuth(definirUsuario);
    } catch (e) {
      console.error("Falha ao iniciar a escuta de autenticação:", e);
      definirUsuario(null);
      return undefined;
    }
  }, [definirUsuario]);

  // O idioma salvo no perfil acompanha o usuário em outro navegador (RF-17).
  // Roda uma vez por sessão: depois disso, quem manda é a tela de Configurações.
  useEffect(() => {
    if (!usuario) {
      idiomaSincronizado.current = false;
      return;
    }
    if (idiomaSincronizado.current) return;
    idiomaSincronizado.current = true;
    if (usuario.idioma && usuario.idioma !== locale) {
      gravarCookieIdioma(usuario.idioma);
      router.refresh();
    }
  }, [usuario, locale, router]);

  return <>{children}</>;
}
