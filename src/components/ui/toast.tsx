"use client";

import { useTranslations } from "next-intl";
import { AlertCircle, Check, X } from "lucide-react";
import { create } from "zustand";

import { cn } from "@/lib/utils";

interface Notificacao {
  id: number;
  mensagem: string;
  tom: "sucesso" | "erro";
}

interface EstadoNotificacao {
  atual: Notificacao | null;
  mostrar: (mensagem: string, tom: Notificacao["tom"]) => void;
  esconder: (id: number) => void;
}

const DURACAO_SUCESSO_MS = 2200;
let proximoId = 0;

const useNotificacao = create<EstadoNotificacao>((set) => ({
  atual: null,
  mostrar: (mensagem, tom) => {
    const id = ++proximoId;
    set({ atual: { id, mensagem, tom } });
    // Erros ficam até a pessoa fechar: um aviso como "cadastro feito, mas o
    // e-mail não saiu" pede uma ação e não pode sumir antes de ser lido.
    if (tom === "sucesso") {
      setTimeout(() => useNotificacao.getState().esconder(id), DURACAO_SUCESSO_MS);
    }
  },
  // Só esconde se ainda for a mesma notificação — uma mais nova não some antes da hora.
  esconder: (id) => set((s) => (s.atual?.id === id ? { atual: null } : s)),
}));

/**
 * Mostra o toast do protótipo ("Configurações salvas com sucesso"). Pode ser
 * chamado de qualquer lugar do cliente; o {@link Notificador} montado no
 * layout raiz é quem desenha. Sucesso some sozinho; erro fica até ser fechado.
 */
export function notificar(mensagem: string, tom: Notificacao["tom"] = "sucesso"): void {
  useNotificacao.getState().mostrar(mensagem, tom);
}

/** Área fixa no rodapé onde o toast aparece. Montada uma única vez. */
export function Notificador() {
  const t = useTranslations("comum");
  const atual = useNotificacao((s) => s.atual);
  const esconder = useNotificacao((s) => s.esconder);

  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-7 z-[80] flex justify-center px-4">
      {atual && (
        <div
          key={atual.id}
          role={atual.tom === "erro" ? "alert" : "status"}
          className={cn(
            "flex animate-entrada items-center gap-2.5 rounded-[13px] px-5 py-3 text-sm font-bold text-white shadow-painel",
            atual.tom === "sucesso" ? "bg-aviso-fundo" : "pointer-events-auto bg-vinho-escuro pr-2.5",
          )}
        >
          {atual.tom === "sucesso" ? (
            <Check aria-hidden className="h-[18px] w-[18px] shrink-0 text-aviso-icone" />
          ) : (
            <AlertCircle aria-hidden className="h-[18px] w-[18px] shrink-0 text-vinho-tint" />
          )}
          <span>{atual.mensagem}</span>
          {atual.tom === "erro" && (
            <button
              type="button"
              onClick={() => esconder(atual.id)}
              aria-label={t("fechar")}
              className="ml-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] text-vinho-tint hover:bg-white/10"
            >
              <X aria-hidden className="h-4 w-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
