"use client";

import { useTranslations } from "next-intl";

import { useAuthStore } from "@/stores/auth.store";

/** Primeiro nome, para a saudação do painel ("Olá, Hícaro"). */
function primeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? nome;
}

/**
 * Saudação do painel inicial, como no protótipo. Enquanto o estado de
 * autenticação carrega, mostra um esqueleto em vez de um nome errado que
 * mudaria logo em seguida.
 */
export function SaudacaoUsuario() {
  const t = useTranslations("inicio");
  const usuario = useAuthStore((s) => s.usuario);
  const carregando = useAuthStore((s) => s.carregando);

  if (carregando) {
    return (
      <div className="mb-6" aria-hidden>
        <div className="h-8 w-56 animate-pulse rounded-lg bg-contorno" />
        <div className="mt-2.5 h-4 w-72 animate-pulse rounded bg-contorno-suave" />
      </div>
    );
  }

  return (
    <div className="mb-6">
      <h1 className="text-[25px] font-extrabold text-tinta">
        {usuario ? t("saudacao", { nome: primeiroNome(usuario.nome) }) : t("bemVindo")}
      </h1>
      <p className="mt-1.5 text-[14.5px] font-medium text-tinta-suave">
        {usuario ? t("panorama") : t("entreParaAcessar")}
      </p>
    </div>
  );
}
