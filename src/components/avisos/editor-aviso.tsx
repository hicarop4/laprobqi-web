"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { TableKit } from "@tiptap/extension-table";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Placeholder } from "@tiptap/extensions";
import { Markdown as MarkdownTiptap } from "tiptap-markdown";

import { urlMarkdownSegura } from "@/lib/url-segura";
import type { Formato } from "@/lib/markdown-edicao";
import {
  BarraFormatacao,
  formatoDoAtalho,
  useEditorMarkdown,
  type AcaoBarra,
} from "@/components/avisos/barra-markdown";
import { PainelInsercao, type DadosInsercao } from "@/components/avisos/painel-insercao";
import { cn } from "@/lib/utils";

type Modo = "visual" | "markdown";

/** O que a serialização do `tiptap-markdown` usa do estado do conversor. */
interface EstadoSerializacao {
  esc(texto: string): string;
  write(texto: string): void;
  closeBlock(no: unknown): void;
}

/**
 * Imagem como bloco também no markdown gerado. A serialização padrão do
 * `tiptap-markdown` trata a imagem como inline e não fecha o bloco, colando
 * o que vem depois (`…png)- item`) e quebrando listas e parágrafos.
 */
const ImagemEmBloco = Image.extend({
  addStorage() {
    return {
      markdown: {
        serialize(estado: EstadoSerializacao, no: { attrs: { alt?: string | null; src?: string | null } }) {
          const alt = estado.esc(no.attrs.alt ?? "");
          // Parênteses e espaços quebrariam a sintaxe `![](...)`.
          const src = String(no.attrs.src ?? "").replace(/[()\s]/g, (c) => encodeURIComponent(c));
          estado.write(`![${alt}](${src})`);
          estado.closeBlock(no);
        },
        parse: {},
      },
    };
  },
});

/** Markdown atual do editor visual (extensão `tiptap-markdown`). */
function markdownDe(editor: Editor): string {
  return (editor.storage as unknown as { markdown: { getMarkdown(): string } }).markdown.getMarkdown();
}

/** Formatos que podem estar "ligados" onde está o cursor, e como perguntar ao editor. */
const ESTADOS: [AcaoBarra, string, Record<string, unknown>?][] = [
  ["negrito", "bold"],
  ["italico", "italic"],
  ["tachado", "strike"],
  ["codigo", "code"],
  ["titulo", "heading", { level: 2 }],
  ["subtitulo", "heading", { level: 3 }],
  ["lista", "bulletList"],
  ["numerada", "orderedList"],
  ["tarefas", "taskList"],
  ["citacao", "blockquote"],
  ["blocoCodigo", "codeBlock"],
  ["link", "link"],
];

/**
 * CAMADA DE APRESENTAÇÃO — editor do texto de um aviso, com dois modos e a
 * mesma barra de formatação:
 *
 * - **visual** (o principal): a pessoa escreve e formata vendo o resultado,
 *   sem ver marcação nenhuma, como no editor do WordPress;
 * - **markdown**: o texto com a marcação, para quem quiser mexer nela.
 *
 * O valor guardado é sempre markdown. O editor visual (TipTap) converte de e
 * para markdown com HTML desligado (`html: false`): HTML colado ou digitado
 * vira texto, nunca elemento. Links só aceitam `http(s)`/`mailto` e imagens
 * não aceitam `data:`; o mural ainda filtra tudo de novo ao exibir.
 */
export function EditorAviso({
  valor,
  aoMudar,
  rotulo,
  idRotulo,
  placeholder,
}: {
  valor: string;
  aoMudar: (texto: string) => void;
  /** Rótulo visível do campo, e o id dele para os leitores de tela. */
  rotulo: string;
  idRotulo: string;
  placeholder: string;
}) {
  const t = useTranslations("avisos.form");
  const tExemplos = useTranslations("avisos.barra.exemplos");
  const [modo, setModo] = useState<Modo>("visual");
  const [insercao, setInsercao] = useState<{ tipo: "link" | "imagem"; rotulo: string } | null>(null);
  const areaTexto = useRef<HTMLTextAreaElement>(null);
  const markdown = useEditorMarkdown(areaTexto, aoMudar);
  // Último markdown que o próprio editor visual emitiu: mudanças de fora
  // (abrir outro aviso, voltar do modo markdown) recarregam o conteúdo.
  const emitido = useRef<string | null>(null);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        // Sublinhado não existe em markdown.
        underline: false,
        link: {
          openOnClick: false,
          autolink: true,
          isAllowedUri: (url) => Boolean(urlMarkdownSegura(url, "link")),
          HTMLAttributes: { rel: "noopener noreferrer nofollow ugc", target: null },
        },
      }),
      // Imagem como bloco (parágrafo próprio), e nunca embutida em `data:`.
      ImagemEmBloco.configure({ inline: false, allowBase64: false }),
      TableKit.configure({ table: { resizable: false } }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Placeholder.configure({ placeholder }),
      MarkdownTiptap.configure({
        html: false,
        tightLists: true,
        bulletListMarker: "-",
        linkify: false,
        breaks: false,
        transformPastedText: true,
      }),
    ],
    content: valor,
    editorProps: {
      attributes: {
        class: "editor-aviso min-h-[220px] px-3.5 py-3 outline-none",
        "aria-labelledby": idRotulo,
        "aria-multiline": "true",
        role: "textbox",
      },
      // Ctrl/Cmd+K abre o mini-popup de link, como no modo markdown.
      handleKeyDown: (view, evento) => {
        if (!(evento.ctrlKey || evento.metaKey) || evento.key.toLowerCase() !== "k") return false;
        const { from, to } = view.state.selection;
        setInsercao({ tipo: "link", rotulo: view.state.doc.textBetween(from, to, " ") });
        return true;
      },
    },
    onUpdate: ({ editor }) => {
      const texto = markdownDe(editor);
      emitido.current = texto;
      aoMudar(texto);
    },
  });

  useEffect(() => {
    if (!editor || valor === emitido.current) return;
    emitido.current = valor;
    editor.commands.setContent(valor, { emitUpdate: false });
  }, [editor, valor]);

  const estado = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e ? ESTADOS.filter(([, nome, attrs]) => e.isActive(nome, attrs)).map(([acao]) => acao) : [],
  });
  const ativos = useMemo(() => new Set<AcaoBarra>(estado ?? []), [estado]);

  function textoSelecionado(): string {
    if (modo === "markdown") {
      const area = areaTexto.current;
      return area ? area.value.slice(area.selectionStart, area.selectionEnd) : "";
    }
    if (!editor) return "";
    const { from, to } = editor.state.selection;
    return editor.state.doc.textBetween(from, to, " ");
  }

  function acionar(acao: AcaoBarra) {
    if (acao === "link" || acao === "imagem") {
      // O texto selecionado vira o texto do link; a imagem entra depois dele,
      // sem apagá-lo, então a legenda começa vazia.
      setInsercao({ tipo: acao, rotulo: acao === "link" ? textoSelecionado() : "" });
      return;
    }
    if (modo === "markdown") {
      if (acao === "desfazer" || acao === "refazer") markdown.historico(acao === "desfazer" ? "undo" : "redo");
      else markdown.aplicar(acao);
      return;
    }
    if (!editor) return;
    const c = editor.chain().focus();
    const comandos: Record<Exclude<AcaoBarra, "link" | "imagem">, () => boolean> = {
      negrito: () => c.toggleBold().run(),
      italico: () => c.toggleItalic().run(),
      tachado: () => c.toggleStrike().run(),
      codigo: () => c.toggleCode().run(),
      titulo: () => c.toggleHeading({ level: 2 }).run(),
      subtitulo: () => c.toggleHeading({ level: 3 }).run(),
      lista: () => c.toggleBulletList().run(),
      numerada: () => c.toggleOrderedList().run(),
      tarefas: () => c.toggleTaskList().run(),
      citacao: () => c.toggleBlockquote().run(),
      blocoCodigo: () => c.toggleCodeBlock().run(),
      tabela: () => c.insertTable({ rows: 3, cols: 2, withHeaderRow: true }).run(),
      linha: () => c.setHorizontalRule().run(),
      desfazer: () => c.undo().run(),
      refazer: () => c.redo().run(),
    };
    comandos[acao]();
  }

  function inserir({ rotulo, url }: DadosInsercao) {
    const tipo = insercao!.tipo;
    setInsercao(null);
    if (modo === "markdown") {
      markdown.aplicar(tipo, { rotulo, url });
      return;
    }
    if (!editor || !url) return;
    const c = editor.chain().focus();
    if (tipo === "imagem") {
      // Legenda vazia fica com o padrão, como no modo markdown.
      const alt = rotulo || tExemplos("imagem");
      c.setTextSelection(editor.state.selection.to).setImage({ src: url, alt }).run();
    } else if (editor.state.selection.empty || rotulo !== textoSelecionado()) {
      // Sem seleção (ou com o texto trocado no mini-popup): insere o texto já com o link.
      const texto = rotulo || url;
      c.insertContent({ type: "text", text: texto, marks: [{ type: "link", attrs: { href: url } }] }).run();
    } else {
      c.extendMarkRange("link").setLink({ href: url }).run();
    }
  }

  function cancelarInsercao() {
    setInsercao(null);
    if (modo === "markdown") areaTexto.current?.focus();
    else editor?.commands.focus();
  }

  return (
    <div className="flex flex-col">
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <span id={idRotulo} className="text-[12.5px] font-bold tracking-wide text-tinta-media">
          {rotulo}
        </span>
        <div className="flex gap-1 rounded-[10px] border border-contorno bg-areia-cartao p-0.5">
          {(["visual", "markdown"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={modo === m}
              onClick={() => {
                setInsercao(null);
                setModo(m);
              }}
              className={cn(
                "rounded-[8px] px-2.5 py-1 text-[12px] font-bold",
                modo === m ? "bg-white text-vinho" : "text-tinta-media hover:text-vinho",
              )}
            >
              {t(`modo.${m}`)}
            </button>
          ))}
        </div>
      </div>

      <div className="relative">
        <BarraFormatacao aoAcionar={acionar} ativos={modo === "visual" ? ativos : undefined} />
        {insercao && (
          <PainelInsercao
            tipo={insercao.tipo}
            rotuloInicial={insercao.rotulo}
            exigirUrl={modo === "visual"}
            aoInserir={inserir}
            aoCancelar={cancelarInsercao}
          />
        )}

        <div
          className={cn(
            "rounded-b-campo border-[1.5px] border-contorno-forte bg-white focus-within:border-vinho",
            modo !== "visual" && "hidden",
          )}
        >
          <EditorContent editor={editor} />
        </div>

        {modo === "markdown" && (
          <textarea
            ref={areaTexto}
            aria-labelledby={idRotulo}
            value={valor}
            onChange={(e) => aoMudar(e.target.value)}
            onKeyDown={(e) => {
              const formato: Formato | undefined = formatoDoAtalho(e);
              if (!formato) return;
              e.preventDefault();
              acionar(formato);
            }}
            placeholder={placeholder}
            rows={10}
            className="block w-full resize-y rounded-b-campo border-[1.5px] border-contorno-forte bg-white px-3.5 py-3 font-mono text-[13.5px] text-tinta outline-none placeholder:text-tinta-suave focus:border-vinho"
          />
        )}
      </div>
    </div>
  );
}
