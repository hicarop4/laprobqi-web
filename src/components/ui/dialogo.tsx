"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Janela modal sobre o elemento nativo `<dialog>`, que já resolve o que é
 * difícil de acertar à mão: prende o foco dentro da janela, fecha com Esc e
 * devolve o foco ao botão que a abriu.
 *
 * Usada nos fluxos que pedem confirmação — checklist do check-out, excluir
 * equipamento com reservas ativas, rejeitar cadastro com motivo.
 */
export function Dialogo({
  aberto,
  aoFechar,
  titulo,
  descricao,
  children,
  rodape,
  className,
}: {
  aberto: boolean;
  aoFechar: () => void;
  titulo: string;
  descricao?: string;
  children?: ReactNode;
  /** Botões de ação, alinhados à direita. */
  rodape?: ReactNode;
  className?: string;
}) {
  const t = useTranslations("comum");
  const ref = useRef<HTMLDialogElement>(null);
  const pressionouNoFundo = useRef(false);
  const idTitulo = useId();
  const idDescricao = useId();

  useEffect(() => {
    const dialogo = ref.current;
    if (!dialogo) return;
    if (aberto && !dialogo.open) dialogo.showModal();
    if (!aberto && dialogo.open) dialogo.close();
  }, [aberto]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={idTitulo}
      aria-describedby={descricao ? idDescricao : undefined}
      // Esc dispara `cancel`; o estado de quem abriu é quem decide fechar.
      onCancel={(e) => {
        e.preventDefault();
        aoFechar();
      }}
      // Clique no fundo escurecido (fora da caixa) fecha a janela — mas só se
      // o botão foi PRESSIONADO lá fora também. Quem seleciona texto dentro e
      // solta o mouse fora gera um `click` no próprio <dialog> (o ancestral
      // comum), que sem essa conferência fecharia a janela sem querer.
      onPointerDown={(e) => {
        pressionouNoFundo.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        const noFundo = pressionouNoFundo.current && e.target === e.currentTarget;
        pressionouNoFundo.current = false;
        if (noFundo) aoFechar();
      }}
      className={cn(
        "w-[calc(100%-32px)] max-w-lg rounded-cartao border border-contorno bg-white p-0 text-tinta shadow-painel backdrop:bg-tinta/40 open:animate-entrada",
        className,
      )}
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id={idTitulo} className="text-lg font-extrabold text-tinta">
              {titulo}
            </h2>
            {descricao && (
              <p id={idDescricao} className="mt-1 text-[13.5px] font-medium text-tinta-suave">
                {descricao}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={aoFechar}
            aria-label={t("fechar")}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-tinta-suave hover:bg-areia-superficie"
          >
            <X aria-hidden className="h-5 w-5" />
          </button>
        </div>
        {children && <div className="mt-5">{children}</div>}
      </div>
      {rodape && (
        <div className="flex flex-wrap justify-end gap-3 border-t border-contorno-suave bg-areia-cartao px-6 py-4">
          {rodape}
        </div>
      )}
    </dialog>
  );
}
