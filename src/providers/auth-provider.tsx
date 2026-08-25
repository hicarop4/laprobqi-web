"use client";

import { useEffect } from "react";

import { escutarMudancaAuth } from "@/services/auth.service";
import { useAuthStore } from "@/stores/auth.store";

/**
 * Provider de autenticação (Client Component). Escuta `onAuthStateChanged` do
 * Firebase Auth e mantém o store Zustand sincronizado para toda a aplicação.
 * Deve envolver o conteúdo do RootLayout para que o estado de autenticação
 * esteja disponível em todas as rotas.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const definirUsuario = useAuthStore((s) => s.definirUsuario);

  useEffect(() => {
    return escutarMudancaAuth(definirUsuario);
  }, [definirUsuario]);

  return <>{children}</>;
}
