"use client";

import { useRef, type KeyboardEvent } from "react";

import { cn } from "@/lib/utils";

export interface Aba<C extends string> {
  chave: C;
  rotulo: string;
  /** Número exibido ao lado do rótulo (ex.: pendências). */
  contagem?: number;
}

/**
 * Abas para alternar entre visões de uma mesma tela (ex.: "Cadastros" e
 * "Coordenador" nas aprovações). Segue o padrão de teclado do WAI-ARIA: as
 * setas mudam de aba, e só a aba ativa entra na ordem do Tab.
 *
 * Quem usa renderiza o painel com `role="tabpanel"` e
 * `aria-labelledby={idAba(chave)}`.
 */
export function Abas<C extends string>({
  abas,
  ativa,
  aoTrocar,
  rotulo,
  className,
}: {
  abas: Aba<C>[];
  ativa: C;
  aoTrocar: (chave: C) => void;
  /** Nome acessível do conjunto de abas. */
  rotulo: string;
  className?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function aoTeclar(e: KeyboardEvent, indice: number) {
    const passo = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!passo) return;
    e.preventDefault();
    const proximo = (indice + passo + abas.length) % abas.length;
    aoTrocar(abas[proximo]!.chave);
    refs.current[proximo]?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label={rotulo}
      className={cn("flex gap-1 rounded-[13px] border border-contorno bg-areia-cartao p-1", className)}
    >
      {abas.map((aba, indice) => {
        const selecionada = aba.chave === ativa;
        return (
          <button
            key={aba.chave}
            ref={(el) => {
              refs.current[indice] = el;
            }}
            id={idAba(aba.chave)}
            type="button"
            role="tab"
            aria-selected={selecionada}
            tabIndex={selecionada ? 0 : -1}
            onClick={() => aoTrocar(aba.chave)}
            onKeyDown={(e) => aoTeclar(e, indice)}
            className={cn(
              "flex flex-1 items-center justify-center gap-2 rounded-[10px] px-4 py-2 text-[13.5px] font-bold transition-colors",
              selecionada ? "bg-white text-vinho shadow-cartao" : "text-tinta-media hover:text-vinho",
            )}
          >
            {aba.rotulo}
            {aba.contagem !== undefined && aba.contagem > 0 && (
              <span className="rounded-lg bg-vinho px-1.5 py-px text-[10.5px] font-extrabold text-white">
                {aba.contagem}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function idAba(chave: string): string {
  return `aba-${chave}`;
}
