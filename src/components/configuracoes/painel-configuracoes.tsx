"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Globe, Lock, LogOut } from "lucide-react";

import { logout, resetarSenha } from "@/services/auth.service";
import { useAuthStore } from "@/stores/auth.store";
import { isCoordenador } from "@/models/usuario";
import { Avatar, SeloPerfil } from "@/components/layout/selo-perfil";
import { cn } from "@/lib/utils";

const IDIOMAS = [
  { codigo: "pt-BR", rotulo: "Português (Brasil)" },
  { codigo: "en", rotulo: "English" },
] as const;

/**
 * Corpo da tela de Configurações (RF-17). Perfil e ações de conta já operam
 * sobre o Firebase Auth; a troca de idioma ainda não persiste — o next-intl
 * está configurado com locale fixo, e ligar a troca dinâmica faz parte do
 * RNF-10. Por isso a opção aparece desabilitada, com o motivo explícito, em vez
 * de fingir que funciona.
 */
export function PainelConfiguracoes() {
  const router = useRouter();
  const usuario = useAuthStore((s) => s.usuario);
  const carregando = useAuthStore((s) => s.carregando);
  const [aviso, setAviso] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function alterarSenha() {
    if (!usuario?.email) return;
    setErro(null);
    setAviso(null);
    setEnviando(true);
    try {
      await resetarSenha(usuario.email);
      setAviso("Enviamos um e-mail para você redefinir a senha.");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível enviar o e-mail.");
    } finally {
      setEnviando(false);
    }
  }

  async function sair() {
    await logout();
    router.push("/login");
  }

  if (carregando) {
    return <div aria-hidden className="h-64 animate-pulse rounded-cartao bg-contorno-suave" />;
  }

  if (!usuario) {
    return (
      <p className="rounded-cartao border border-contorno bg-areia-cartao p-6 text-sm font-semibold text-tinta-suave">
        Sessão não encontrada. Entre novamente para ver suas configurações.
      </p>
    );
  }

  return (
    <div className="flex max-w-[680px] flex-col gap-[18px]">
      <section className="rounded-cartao border border-contorno bg-areia-cartao p-6">
        <h2 className="mb-4 text-xs font-extrabold uppercase tracking-[0.08em] text-tinta-fraca">
          Perfil do usuário
        </h2>
        <div className="flex flex-wrap items-center gap-4">
          <Avatar nome={usuario.nome} className="h-[62px] w-[62px] text-[22px]" />
          <div className="min-w-0 flex-1">
            <p className="text-[17px] font-extrabold text-tinta">{usuario.nome}</p>
            <p className="mt-0.5 truncate text-[13.5px] font-semibold text-tinta-suave">
              {usuario.email}
            </p>
          </div>
          <SeloPerfil rotulo={isCoordenador(usuario) ? "COORDENADOR" : "ALUNO"} />
        </div>
      </section>

      <section className="rounded-cartao border border-contorno bg-areia-cartao p-6">
        <h2 className="mb-4 text-xs font-extrabold uppercase tracking-[0.08em] text-tinta-fraca">
          Idioma da interface
        </h2>
        <div className="flex flex-col gap-3 sm:flex-row">
          {IDIOMAS.map((idioma, indice) => {
            const ativo = indice === 0;
            return (
              <button
                key={idioma.codigo}
                type="button"
                disabled
                aria-pressed={ativo}
                className={cn(
                  "flex flex-1 cursor-not-allowed flex-col items-start gap-2.5 rounded-[14px] border-[1.5px] p-[18px] text-left",
                  ativo
                    ? "border-ouro bg-ouro-tint/50"
                    : "border-contorno-forte bg-white opacity-60",
                )}
              >
                <Globe aria-hidden className="h-[22px] w-[22px] text-tinta-media" />
                <span className="text-sm font-extrabold text-tinta">{idioma.rotulo}</span>
                <span
                  aria-hidden
                  className={cn(
                    "flex h-5 w-5 items-center justify-center rounded-full border-2",
                    ativo ? "border-ouro-escuro" : "border-tinta-tenue bg-white",
                  )}
                >
                  {ativo && <span className="h-2.5 w-2.5 rounded-full bg-ouro-escuro" />}
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-[12.5px] font-semibold text-tinta-fraca">
          A troca de idioma sem recarregar a página (RNF-10) ainda será
          implementada. Por ora a interface está fixa em Português (Brasil).
        </p>
      </section>

      <section className="rounded-cartao border border-contorno bg-areia-cartao p-6">
        <h2 className="mb-4 text-xs font-extrabold uppercase tracking-[0.08em] text-tinta-fraca">
          Segurança &amp; conta
        </h2>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={alterarSenha}
            disabled={enviando}
            className="flex h-12 items-center gap-2.5 rounded-campo border-[1.5px] border-contorno-forte bg-white px-5 text-[13.5px] font-extrabold text-vinho-escuro transition-colors hover:bg-areia-superficie disabled:opacity-60"
          >
            <Lock aria-hidden className="h-[18px] w-[18px]" />
            {enviando ? "Enviando…" : "Alterar senha"}
          </button>
          <button
            type="button"
            onClick={sair}
            className="flex h-12 items-center gap-2.5 rounded-campo bg-vinho px-5 text-[13.5px] font-extrabold text-white transition-colors hover:bg-vinho-escuro"
          >
            <LogOut aria-hidden className="h-[18px] w-[18px]" />
            Encerrar sessão
          </button>
        </div>

        {aviso && (
          <p
            role="status"
            className="mt-4 flex items-center gap-2 text-[13.5px] font-bold text-positivo"
          >
            <Check aria-hidden className="h-[18px] w-[18px]" />
            {aviso}
          </p>
        )}
        {erro && (
          <p role="alert" className="mt-4 text-[13.5px] font-bold text-negativo">
            {erro}
          </p>
        )}
      </section>
    </div>
  );
}
