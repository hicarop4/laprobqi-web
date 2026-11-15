"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Pencil, Pin, Trash2 } from "lucide-react";

import { useAuthStore } from "@/stores/auth.store";
import { isCoordenador } from "@/models/usuario";
import type { Aviso } from "@/models/aviso";
import { FUSO_LABORATORIO } from "@/models/fuso-laboratorio";
import { Markdown } from "@/components/avisos/markdown";
import { Cartao } from "@/components/ui/cartao";
import { Selo } from "@/components/ui/selo";
import { cn } from "@/lib/utils";

/**
 * CAMADA DE APRESENTAÇÃO — um aviso do mural, já com o texto inteiro (sem
 * clicar para abrir). O Coordenador edita e exclui pelos ícones do canto.
 */
export function CartaoAviso({
  aviso,
  aoEditar,
  aoExcluir,
}: {
  aviso: Aviso;
  aoEditar: () => void;
  aoExcluir: () => void;
}) {
  const t = useTranslations("avisos");
  const formatar = useFormatter();
  const coordenador = isCoordenador(useAuthStore((s) => s.usuario));
  const quando = (instante: Date) =>
    formatar.dateTime(instante, {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: FUSO_LABORATORIO,
    });

  return (
    <Cartao como="article" tom="branco" className={cn(aviso.fixado && "border-ouro-borda")}>
      <header className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {aviso.fixado && (
              <Selo tom="ouro">
                <Pin aria-hidden className="h-3 w-3" />
                {t("fixado")}
              </Selo>
            )}
            <h2 className="text-[17px] font-extrabold text-tinta">{aviso.titulo}</h2>
          </div>
          <p className="mt-1 text-[12.5px] font-semibold text-tinta-suave">
            {aviso.autorNome} · {quando(aviso.criadoEm)}
            {aviso.editadoEm && ` · ${t("editado")}`}
          </p>
        </div>
        {coordenador && (
          <div className="flex shrink-0 gap-1">
            <button
              type="button"
              onClick={aoEditar}
              aria-label={t("editar")}
              title={t("editar")}
              className="flex h-9 w-9 items-center justify-center rounded-[10px] text-tinta-suave hover:bg-vinho-tint hover:text-vinho"
            >
              <Pencil aria-hidden className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={aoExcluir}
              aria-label={t("excluir")}
              title={t("excluir")}
              className="flex h-9 w-9 items-center justify-center rounded-[10px] text-tinta-suave hover:bg-negativo/10 hover:text-negativo"
            >
              <Trash2 aria-hidden className="h-4 w-4" />
            </button>
          </div>
        )}
      </header>

      <Markdown texto={aviso.conteudo} className="mt-3" />
    </Cartao>
  );
}
