"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { LogOut, Settings } from "lucide-react";

import { cn } from "@/lib/utils";
import { ITEM_INICIO, modulosVisiveis } from "@/lib/modulos";
import { Logo } from "@/components/layout/logo";
import { IndicadorNavegacao } from "@/components/layout/indicador-navegacao";
import { useModulosOcultos } from "@/hooks/use-modulos-ocultos";
import { useAuthStore } from "@/stores/auth.store";
import { Esqueleto } from "@/components/ui/esqueleto";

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
  const t = useTranslations("navegacao");
  const tModulos = useTranslations("modulos");
  const tComum = useTranslations("comum");
  const caminho = usePathname();
  const ocultos = useModulosOcultos();
  // Sem saber o perfil e os módulos ocultos, a lista de itens seria um chute:
  // o menu mostraria itens que logo em seguida sumiriam (ou apareceriam).
  const carregandoSessao = useAuthStore((s) => s.carregando);
  const modulos = ocultos && !carregandoSessao ? modulosVisiveis(ehCoordenador, ocultos) : null;

  const estiloItem = (ativo: boolean) =>
    cn(
      "flex w-full items-center gap-3 rounded-[11px] px-3 py-2.5 text-left text-[13.5px] font-bold",
      ativo ? "bg-vinho text-white" : "text-tinta-media hover:bg-vinho-tint",
    );

  return (
    <nav
      aria-label={t("principal")}
      className="flex h-full flex-col border-r border-contorno-suave bg-areia-cartao px-3.5 py-5"
    >
      <Link
        href={ITEM_INICIO.href}
        onClick={aoNavegar}
        className="flex items-center gap-3 px-2 pb-4 pt-1.5"
      >
        <Logo tamanho={36} />
        <span className="leading-none">
          <span className="block text-base font-extrabold tracking-wider text-vinho">
            LAPROBQI
          </span>
          {carregandoSessao ? (
            <Esqueleto className="mt-1 h-2.5 w-24 rounded" />
          ) : (
            <span className="mt-0.5 block text-[10px] font-bold tracking-wide text-tinta-fraca">
              {t(ehCoordenador ? "painelCoordenador" : "painelLaboratorio")}
            </span>
          )}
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
          <span className="flex-1">{t("inicio")}</span>
          <IndicadorNavegacao />
        </Link>

        {!modulos &&
          [0, 1, 2, 3, 4, 5].map((i) => (
            <Esqueleto key={i} className="my-1 h-8 rounded-[11px]" />
          ))}

        {modulos?.map((modulo) => {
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
                <span className="flex-1 text-left">{tModulos(`${modulo.chave}.nav`)}</span>
                <span className="rounded-md bg-contorno px-1.5 py-0.5 text-[9.5px] font-extrabold tracking-wide text-tinta-fraca">
                  {tComum("emBreve")}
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
              <span className="flex-1">{tModulos(`${modulo.chave}.nav`)}</span>
              <IndicadorNavegacao />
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
          <span className="flex-1">{t("configuracoes")}</span>
          <IndicadorNavegacao />
        </Link>
        <button
          type="button"
          onClick={aoSair}
          className="flex w-full items-center gap-3 rounded-[11px] px-3 py-2.5 text-left text-[13.5px] font-bold text-tinta-suave hover:bg-vinho-tint hover:text-vinho"
        >
          <LogOut aria-hidden className="h-[19px] w-[19px] shrink-0" />
          <span className="flex-1">{tComum("sair")}</span>
        </button>
      </div>
    </nav>
  );
}
