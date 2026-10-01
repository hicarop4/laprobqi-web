"use client";

import { AlertCircle, Check } from "lucide-react";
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

const DURACAO_MS = 2200;
let proximoId = 0;

const useNotificacao = create<EstadoNotificacao>((set) => ({
  atual: null,
  mostrar: (mensagem, tom) => {
    const id = ++proximoId;
    set({ atual: { id, mensagem, tom } });
    setTimeout(() => useNotificacao.getState().esconder(id), DURACAO_MS);
  },
  // Só esconde se ainda for a mesma notificação — uma mais nova não some antes da hora.
  esconder: (id) => set((s) => (s.atual?.id === id ? { atual: null } : s)),
}));

/**
 * Mostra o toast do protótipo ("Configurações salvas com sucesso"). Pode ser
 * chamado de qualquer lugar do cliente; o {@link Notificador} montado no
 * layout raiz é quem desenha.
 */
export function notificar(mensagem: string, tom: Notificacao["tom"] = "sucesso"): void {
  useNotificacao.getState().mostrar(mensagem, tom);
}

/** Área fixa no rodapé onde o toast aparece. Montada uma única vez. */
export function Notificador() {
  const atual = useNotificacao((s) => s.atual);

  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-7 z-[80] flex justify-center px-4">
      {atual && (
        <div
          key={atual.id}
          className={cn(
            "flex animate-entrada items-center gap-2.5 rounded-[13px] px-5 py-3 text-sm font-bold text-white shadow-painel",
            atual.tom === "sucesso" ? "bg-aviso-fundo" : "bg-vinho-escuro",
          )}
        >
          {atual.tom === "sucesso" ? (
            <Check aria-hidden className="h-[18px] w-[18px] text-aviso-icone" />
          ) : (
            <AlertCircle aria-hidden className="h-[18px] w-[18px] text-vinho-tint" />
          )}
          {atual.mensagem}
        </div>
      )}
    </div>
  );
}
