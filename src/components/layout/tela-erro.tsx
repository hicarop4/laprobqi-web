"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { RotateCcw, TriangleAlert } from "lucide-react";

import { ITEM_INICIO } from "@/lib/modulos";
import { Botao, variantesBotao } from "@/components/ui/botao";
import { EstadoVazio } from "@/components/ui/estado-vazio";

/**
 * Conteúdo das páginas de erro (`error.tsx`) do App Router. Sem elas, uma
 * exceção numa tela mostrava a página genérica do Next, sem saída. Aqui a
 * pessoa tenta de novo ou volta ao início; o detalhe técnico vai só para o
 * console, para não expor nada do sistema na tela.
 */
export function TelaErro({ erro, tentarDeNovo }: { erro: Error; tentarDeNovo: () => void }) {
  const t = useTranslations("erroPagina");

  useEffect(() => {
    console.error(erro);
  }, [erro]);

  return (
    <EstadoVazio
      icone={TriangleAlert}
      titulo={t("titulo")}
      descricao={t("texto")}
      className="mx-auto max-w-lg"
      acao={
        <div className="flex flex-wrap justify-center gap-3">
          <Botao variante="primario" onClick={tentarDeNovo}>
            <RotateCcw aria-hidden className="h-[18px] w-[18px]" />
            {t("tentarNovamente")}
          </Botao>
          <Link href={ITEM_INICIO.href} className={variantesBotao({ variante: "contorno" })}>
            {t("voltarInicio")}
          </Link>
        </div>
      }
    />
  );
}
