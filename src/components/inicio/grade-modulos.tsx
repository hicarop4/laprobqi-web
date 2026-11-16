"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ChevronRight } from "lucide-react";

import { modulosVisiveis, type Modulo } from "@/lib/modulos";
import { Esqueleto } from "@/components/ui/esqueleto";
import { isCoordenador } from "@/models/usuario";
import { useAuthStore } from "@/stores/auth.store";
import { cn } from "@/lib/utils";
import { IndicadorNavegacao } from "@/components/layout/indicador-navegacao";
import { useModulosOcultos } from "@/hooks/use-modulos-ocultos";

/**
 * Grade de módulos do painel inicial, conforme o protótipo. Módulos exclusivos
 * de Coordenador ganham o selo COORD e só aparecem para esse perfil (RF-03).
 *
 * Os ainda não implementados são renderizados como cartão inerte com o rótulo
 * "Em breve", em vez de links que não levam a lugar nenhum.
 */
export function GradeModulos() {
  const t = useTranslations("inicio");
  const usuario = useAuthStore((s) => s.usuario);
  const ocultos = useModulosOcultos();
  // Sem a lista de ocultos, um módulo escondido apareceria e logo sumiria.
  const modulos = ocultos ? modulosVisiveis(isCoordenador(usuario), ocultos) : null;

  return (
    <>
      <p className="mb-3.5 text-[13px] font-extrabold uppercase tracking-[0.06em] text-tinta-fraca">
        {t("modulos")}
      </p>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {!modulos &&
          [0, 1, 2, 3, 4, 5].map((i) => (
            <li key={i} aria-hidden>
              <Esqueleto className="h-[92px]" />
            </li>
          ))}
        {modulos?.map((modulo) => (
          <li key={modulo.chave}>
            <CartaoModulo modulo={modulo} />
          </li>
        ))}
      </ul>
    </>
  );
}

function CartaoModulo({ modulo }: { modulo: Modulo }) {
  const t = useTranslations("modulos");
  const tComum = useTranslations("comum");
  const Icone = modulo.icone;
  const destaque = modulo.soCoordenador;

  const conteudo = (
    <>
      <span
        aria-hidden
        className={cn(
          "flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-[13px]",
          destaque ? "bg-ouro-tint text-ouro-texto" : "bg-vinho-tint text-vinho",
          !modulo.disponivel && "opacity-60",
        )}
      >
        <Icone className="h-6 w-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "text-[15px] font-extrabold",
              modulo.disponivel ? "text-tinta" : "text-tinta-suave",
            )}
          >
            {t(`${modulo.chave}.titulo`)}
          </span>
          {destaque && (
            <span className="rounded-md border border-ouro-borda bg-ouro-tint px-1.5 py-px text-[9.5px] font-extrabold tracking-wide text-ouro-texto">
              {tComum("coord")}
            </span>
          )}
          {!modulo.disponivel && (
            <span className="rounded-md bg-contorno px-1.5 py-px text-[9.5px] font-extrabold tracking-wide text-tinta-fraca">
              {tComum("emBreve")}
            </span>
          )}
        </span>
        <span className="mt-1.5 block text-[12.5px] font-semibold leading-relaxed text-tinta-suave">
          {t(`${modulo.chave}.descricao`)}
        </span>
      </span>
    </>
  );

  if (!modulo.disponivel) {
    return (
      <div
        aria-disabled="true"
        className="flex h-full items-start gap-4 rounded-cartao border border-contorno bg-areia-cartao p-5"
      >
        {conteudo}
      </div>
    );
  }

  return (
    <Link
      href={modulo.href}
      className="flex h-full items-start gap-4 rounded-cartao border border-contorno bg-white p-5 hover:border-ouro-borda"
    >
      {conteudo}
      <IndicadorNavegacao className="mt-1 h-[18px] w-[18px]" />
      <ChevronRight aria-hidden className="mt-1 h-[18px] w-[18px] shrink-0 text-tinta-tenue" />
    </Link>
  );
}
