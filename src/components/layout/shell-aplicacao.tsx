"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Menu, X } from "lucide-react";

import { logout } from "@/services/auth.service";
import { useAuthStore } from "@/stores/auth.store";
import { isCoordenador } from "@/models/usuario";
import { Avatar } from "@/components/layout/selo-perfil";
import { NavegacaoLateral } from "@/components/layout/navegacao-lateral";
import { GuardaRota } from "@/components/layout/guarda-rota";
import { Esqueleto } from "@/components/ui/esqueleto";
import { Logo } from "@/components/layout/logo";
import { ReconciliadorUso } from "@/components/layout/reconciliador-uso";
import { BuscaGlobal } from "@/components/layout/busca-global";

/**
 * Shell das rotas autenticadas: navegação lateral fixa e barra superior, como
 * no protótipo. Abaixo de `lg` a lateral vira um menu sobreposto, acionado pelo
 * botão no cabeçalho — o protótipo desenha web e mobile como telas separadas, e
 * esta é a forma de atender aos dois com um só código (RNF-01).
 */
export function ShellAplicacao({ children }: { children: React.ReactNode }) {
  const t = useTranslations("navegacao");
  const tComum = useTranslations("comum");
  const tPerfil = useTranslations("perfil");
  const router = useRouter();
  const usuario = useAuthStore((s) => s.usuario);
  const carregando = useAuthStore((s) => s.carregando);
  const [menuAberto, setMenuAberto] = useState(false);

  const ehCoordenador = isCoordenador(usuario);
  const nome = usuario?.nome || tComum("visitante");

  async function sair() {
    await logout();
    router.push("/login");
  }

  return (
    <div className="flex min-h-screen bg-white">
      <ReconciliadorUso />
      {/* Lateral fixa a partir de lg */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="fixed inset-y-0 w-64">
          <NavegacaoLateral ehCoordenador={ehCoordenador} aoSair={sair} />
        </div>
      </aside>

      {/* Lateral sobreposta no mobile */}
      {menuAberto && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label={t("fecharMenu")}
            onClick={() => setMenuAberto(false)}
            className="absolute inset-0 bg-tinta/40"
          />
          <div className="absolute inset-y-0 left-0 w-64 animate-entrada shadow-painel">
            <NavegacaoLateral
              ehCoordenador={ehCoordenador}
              aoNavegar={() => setMenuAberto(false)}
              aoSair={sair}
            />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-[70px] shrink-0 items-center gap-4 border-b border-contorno-suave px-4 sm:px-7">
          <button
            type="button"
            onClick={() => setMenuAberto(true)}
            aria-label={t("abrirMenu")}
            aria-expanded={menuAberto}
            className="flex h-[42px] w-[42px] items-center justify-center rounded-[11px] border border-contorno-forte bg-areia-superficie text-tinta-media lg:hidden"
          >
            {menuAberto ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <Logo tamanho={34} alt="LaProBqi" className="sm:hidden" />

          <BuscaGlobal />

          <div className="flex-1" />

          {/* Sem o perfil carregado, nada de nome nem de "Aluno" para um
              Coordenador: só o esqueleto. */}
          {carregando ? (
            <div role="status" className="flex items-center gap-2.5">
              <span className="sr-only">{tComum("carregando")}</span>
              <Esqueleto className="h-10 w-10 rounded-full" />
              <div className="hidden flex-col gap-1.5 sm:flex">
                <Esqueleto className="h-3 w-24 rounded" />
                <Esqueleto className="h-2.5 w-16 rounded" />
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2.5">
              <Avatar nome={nome} />
              <div className="hidden leading-tight sm:block">
                <div className="text-[13.5px] font-extrabold text-tinta">{nome}</div>
                <div className="text-[11px] font-bold text-ouro-escuro">
                  {tPerfil(ehCoordenador ? "COORDENADOR" : "ALUNO")}
                </div>
              </div>
            </div>
          )}
        </header>

        <main className="rolagem-suave flex-1 overflow-auto p-5 sm:p-7">
          <GuardaRota>{children}</GuardaRota>
        </main>
      </div>
    </div>
  );
}
