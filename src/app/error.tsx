"use client";

import { TelaErro } from "@/components/layout/tela-erro";

/**
 * Erro fora das telas autenticadas (login, definir senha) ou no próprio shell.
 * As telas internas têm o seu, em `(app)/error.tsx`, que mantém o menu.
 */
export default function Erro({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-areia-superficie px-5 py-12">
      <TelaErro erro={error} tentarDeNovo={reset} />
    </main>
  );
}
