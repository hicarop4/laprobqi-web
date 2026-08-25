"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Settings } from "lucide-react";

import { cn } from "@/lib/utils";
import { ITEM_INICIO, modulosVisiveis } from "@/lib/modulos";

/**
 * Navegação lateral do protótipo (256 px). Marca o item da rota atual e oculta
 * os módulos exclusivos de Coordenador para quem é Aluno (RF-03).
 *
 * Módulos ainda não implementados aparecem esmaecidos e não navegáveis, com o
 * rótulo "Em breve" — decisão tomada a partir do retorno dos usuários do app
 * Android, que reclamaram de botões que não fazem nada.
 */
export function NavegacaoLateral({
  ehCoordenador,
  aoNavegar,
  aoSair,
}: {
  ehCoordenador: boolean;
  /** Chamado ao clicar num item — usado para fechar o menu no mobile. */
  aoNavegar?: () => void;
  aoSair: () => void;
}) {
  const caminho = usePathname();
  const modulos = modulosVisiveis(ehCoordenador);

  const estiloItem = (ativo: boolean) =>
    cn(
      "flex w-full items-center gap-3 rounded-[11px] px-3 py-2.5 text-left text-[13.5px] font-bold transition-colors",
      ativo ? "bg-vinho text-white" : "text-tinta-media hover:bg-vinho-tint",
    );

  return (
    <nav
      aria-label="Navegação principal"
      className="flex h-full flex-col border-r border-contorno-suave bg-areia-cartao px-3.5 py-5"
    >
      <Link
        href={ITEM_INICIO.href}
        onClick={aoNavegar}
        className="flex items-center gap-3 px-2 pb-4 pt-1.5"
      >
        <Image src="/logo.png" alt="" width={36} height={36} className="h-9 w-9 object-contain" />
        <span className="leading-none">
          <span className="block text-base font-extrabold tracking-wider text-vinho">
            LAPROBQI
          </span>
          <span className="mt-0.5 block text-[10px] font-bold tracking-wide text-tinta-fraca">
            {ehCoordenador ? "Painel do coordenador" : "Painel do laboratório"}
          </span>
        </span>
      </Link>

      <div className="rolagem-suave flex flex-1 flex-col gap-0.5 overflow-auto">
        <Link
          href={ITEM_INICIO.href}
          onClick={aoNavegar}
          aria-current={caminho === ITEM_INICIO.href ? "page" : undefined}
          className={estiloItem(caminho === ITEM_INICIO.href)}
        >
          <ITEM_INICIO.icone aria-hidden className="h-[19px] w-[19px] shrink-0" />
          <span className="flex-1">{ITEM_INICIO.rotuloNav}</span>
        </Link>

        {modulos.map((modulo) => {
          const ativo = caminho.startsWith(modulo.href);
          const Icone = modulo.icone;

          if (!modulo.disponivel) {
            return (
              <span
                key={modulo.chave}
                aria-disabled="true"
                className="flex w-full cursor-not-allowed items-center gap-3 rounded-[11px] px-3 py-2.5 text-[13.5px] font-bold text-tinta-fraca/70"
              >
                <Icone aria-hidden className="h-[19px] w-[19px] shrink-0" />
                <span className="flex-1 text-left">{modulo.rotuloNav}</span>
                <span className="rounded-md bg-contorno px-1.5 py-0.5 text-[9.5px] font-extrabold tracking-wide text-tinta-fraca">
                  EM BREVE
                </span>
              </span>
            );
          }

          return (
            <Link
              key={modulo.chave}
              href={modulo.href}
              onClick={aoNavegar}
              aria-current={ativo ? "page" : undefined}
              className={estiloItem(ativo)}
            >
              <Icone aria-hidden className="h-[19px] w-[19px] shrink-0" />
              <span className="flex-1">{modulo.rotuloNav}</span>
            </Link>
          );
        })}
      </div>

      <div className="mt-2 flex flex-col gap-0.5 border-t border-contorno-suave pt-2.5">
        <Link
          href="/configuracoes"
          onClick={aoNavegar}
          aria-current={caminho === "/configuracoes" ? "page" : undefined}
          className={estiloItem(caminho === "/configuracoes")}
        >
          <Settings aria-hidden className="h-[19px] w-[19px] shrink-0" />
          <span className="flex-1">Configurações</span>
        </Link>
        <button
          type="button"
          onClick={aoSair}
          className="flex w-full items-center gap-3 rounded-[11px] px-3 py-2.5 text-left text-[13.5px] font-bold text-tinta-suave transition-colors hover:bg-vinho-tint hover:text-vinho"
        >
          <LogOut aria-hidden className="h-[19px] w-[19px] shrink-0" />
          <span className="flex-1">Sair</span>
        </button>
      </div>
    </nav>
  );
}
