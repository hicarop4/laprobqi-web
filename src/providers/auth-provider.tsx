"use client";

import { useEffect } from "react";

import { escutarMudancaAuth } from "@/services/auth.service";
import { useAuthStore } from "@/stores/auth.store";

/**
 * Provider de autenticação (Client Component). Escuta `onAuthStateChanged` do
 * Firebase Auth e mantém o store Zustand sincronizado para toda a aplicação.
 * Deve envolver o conteúdo do RootLayout para que o estado de autenticação
 * esteja disponível em todas as rotas.
 *
 * Como envolve toda a árvore, uma exceção aqui derrubaria inclusive as páginas
 * públicas. Por isso a assinatura do listener é protegida: se o Firebase não
 * estiver configurado (RNF-05), o app segue renderizando como não autenticado e
 * cada tela reporta o erro no seu próprio contexto.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const definirUsuario = useAuthStore((s) => s.definirUsuario);

  useEffect(() => {
    try {
      return escutarMudancaAuth(definirUsuario);
    } catch (e) {
      console.error("Falha ao iniciar a escuta de autenticação:", e);
      definirUsuario(null);
      return undefined;
    }
  }, [definirUsuario]);

  return <>{children}</>;
}
