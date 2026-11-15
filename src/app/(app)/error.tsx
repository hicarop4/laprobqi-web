"use client";

import { TelaErro } from "@/components/layout/tela-erro";

/**
 * Erro numa tela autenticada. Fica dentro do shell: o menu continua
 * disponível, e só o conteúdo da tela é trocado pela mensagem.
 */
export default function ErroDaTela({ error, reset }: { error: Error; reset: () => void }) {
  return <TelaErro erro={error} tentarDeNovo={reset} />;
}
