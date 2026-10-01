"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Menu, Search, X } from "lucide-react";

import { logout } from "@/services/auth.service";
import { useAuthStore } from "@/stores/auth.store";
import { isCoordenador } from "@/models/usuario";
import { Avatar } from "@/components/layout/selo-perfil";
import { NavegacaoLateral } from "@/components/layout/navegacao-lateral";
import { GuardaRota } from "@/components/layout/guarda-rota";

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

          <Image
            src="/logo.png"
            alt="LaProBqi"
            width={34}
            height={34}
            className="h-[34px] w-[34px] object-contain sm:hidden"
          />

          <label className="hidden h-[42px] w-80 max-w-[42%] items-center gap-2.5 rounded-[11px] border border-contorno-forte bg-areia-superficie px-3.5 transition-colors focus-within:border-vinho sm:flex">
            <Search aria-hidden className="h-[17px] w-[17px] shrink-0 text-tinta-tenue" />
            <span className="sr-only">{t("buscar")}</span>
            <input
              type="search"
              placeholder={t("buscarPlaceholder")}
              className="w-full border-none bg-transparent text-[13.5px] text-tinta outline-none placeholder:text-tinta-suave"
            />
          </label>

          <div className="flex-1" />

          <div className="flex items-center gap-2.5">
            <Avatar nome={nome} />
            <div className="hidden leading-tight sm:block">
              <div className="text-[13.5px] font-extrabold text-tinta">
                {carregando ? tComum("carregando") : nome}
              </div>
              <div className="text-[11px] font-bold text-ouro-escuro">
                {tPerfil(ehCoordenador ? "COORDENADOR" : "ALUNO")}
              </div>
            </div>
          </div>
        </header>

        <main className="rolagem-suave flex-1 overflow-auto p-5 sm:p-7">
          <GuardaRota>{children}</GuardaRota>
        </main>
      </div>
    </div>
  );
}
