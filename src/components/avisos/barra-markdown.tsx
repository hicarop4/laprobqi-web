"use client";

import { Fragment, useCallback, type RefObject } from "react";
import { useTranslations } from "next-intl";
import {
  Bold,
  Code,
  Heading2,
  Heading3,
  Image,
  Italic,
  Link,
  List,
  ListChecks,
  ListOrdered,
  Redo2,
  SeparatorHorizontal,
  SquareCode,
  Strikethrough,
  Table,
  TextQuote,
  Undo2,
  type LucideIcon,
} from "lucide-react";

import { ATALHOS, aplicarEdicao, aplicarFormato, type Formato } from "@/lib/markdown-edicao";
import { cn } from "@/lib/utils";

/** Ação da barra: um formato, ou desfazer/refazer. */
export type AcaoBarra = Formato | "desfazer" | "refazer";

/** Grupos da barra, separados por um traço, na ordem do editor do WordPress. */
const GRUPOS: { acao: AcaoBarra; icone: LucideIcon }[][] = [
  [
    { acao: "negrito", icone: Bold },
    { acao: "italico", icone: Italic },
    { acao: "tachado", icone: Strikethrough },
  ],
  [
    { acao: "titulo", icone: Heading2 },
    { acao: "subtitulo", icone: Heading3 },
  ],
  [
    { acao: "lista", icone: List },
    { acao: "numerada", icone: ListOrdered },
    { acao: "tarefas", icone: ListChecks },
    { acao: "citacao", icone: TextQuote },
  ],
  [
    { acao: "link", icone: Link },
    { acao: "imagem", icone: Image },
  ],
  [
    { acao: "codigo", icone: Code },
    { acao: "blocoCodigo", icone: SquareCode },
    { acao: "tabela", icone: Table },
    { acao: "linha", icone: SeparatorHorizontal },
  ],
  [
    { acao: "desfazer", icone: Undo2 },
    { acao: "refazer", icone: Redo2 },
  ],
];

/**
 * CAMADA DE APRESENTAÇÃO — barra de formatação do editor de avisos, como a do
 * WordPress. Serve aos dois modos do editor (visual e markdown): quem a usa
 * decide o que cada ação faz. Alinhamento, cor e sublinhado ficam de fora
 * porque exigiriam HTML, que o mural não aceita (proteção contra XSS).
 */
export function BarraFormatacao({
  aoAcionar,
  ativos,
  className,
}: {
  aoAcionar: (acao: AcaoBarra) => void;
  /** Formatos ligados onde está o cursor (só no modo visual). */
  ativos?: ReadonlySet<AcaoBarra>;
  className?: string;
}) {
  const t = useTranslations("avisos.barra");
  return (
    <div
      role="toolbar"
      aria-label={t("rotulo")}
      className={cn(
        "flex flex-wrap items-center gap-0.5 rounded-t-campo border-[1.5px] border-b-0 border-contorno-forte bg-areia-cartao px-1.5 py-1",
        className,
      )}
    >
      {GRUPOS.map((grupo, i) => (
        <Fragment key={i}>
          {i > 0 && <span aria-hidden className="mx-1 h-5 w-px bg-contorno-forte" />}
          {grupo.map(({ acao, icone: Icone }) => {
            const ativo = ativos?.has(acao) ?? false;
            const rotulo = acao === "desfazer" || acao === "refazer" ? t(acao) : t(`formatos.${acao}`);
            return (
              <button
                key={acao}
                type="button"
                // Clicar não tira o foco do texto, para a seleção não se perder.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => aoAcionar(acao)}
                aria-label={rotulo}
                aria-pressed={ativos ? ativo : undefined}
                title={rotulo}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-[8px] hover:bg-vinho-tint hover:text-vinho",
                  ativo ? "bg-vinho-tint text-vinho" : "text-tinta-media",
                )}
              >
                <Icone aria-hidden className="h-4 w-4" />
              </button>
            );
          })}
        </Fragment>
      ))}
    </div>
  );
}

/**
 * Modo markdown: aplica um formato na seleção da área de texto e trata os
 * atalhos de teclado.
 *
 * A troca do texto passa por `execCommand("insertText")`, e não pelo estado
 * do React, para o Ctrl+Z do navegador continuar desfazendo a formatação; o
 * evento `input` que ele dispara atualiza o estado normalmente. Onde o
 * navegador não oferecer o comando, o texto é trocado direto (sem desfazer).
 */
export function useEditorMarkdown(
  alvo: RefObject<HTMLTextAreaElement | null>,
  aoMudar: (texto: string) => void,
) {
  const t = useTranslations("avisos.barra.exemplos");

  const aplicar = useCallback(
    (formato: Formato, dados?: { rotulo?: string; url?: string }) => {
      const area = alvo.current;
      if (!area) return;
      const edicao = aplicarFormato(
        area.value,
        area.selectionStart,
        area.selectionEnd,
        formato,
        {
          texto: t("texto"),
          link: t("link"),
          imagem: t("imagem"),
          codigo: t("codigo"),
          coluna: t("coluna"),
        },
        dados,
      );
      area.focus();
      area.setSelectionRange(edicao.inicio, edicao.fim);
      const inserido =
        typeof document.execCommand === "function" &&
        document.execCommand("insertText", false, edicao.insercao);
      if (!inserido) aoMudar(aplicarEdicao(area.value, edicao));
      // Depois que o React aplicar o texto novo, seleciona o que a pessoa vai digitar.
      setTimeout(() => {
        area.focus();
        area.setSelectionRange(...edicao.selecao);
      }, 0);
    },
    [alvo, aoMudar, t],
  );

  const historico = useCallback(
    (comando: "undo" | "redo") => {
      alvo.current?.focus();
      document.execCommand?.(comando);
    },
    [alvo],
  );

  return { aplicar, historico };
}

/** Formato do atalho de teclado (Ctrl/Cmd + B, I ou K), ou `undefined`. */
export function formatoDoAtalho(e: React.KeyboardEvent): Formato | undefined {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return undefined;
  return ATALHOS[e.key.toLowerCase()];
}
