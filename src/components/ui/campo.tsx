import { forwardRef, useId, type InputHTMLAttributes } from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export interface CampoProps extends InputHTMLAttributes<HTMLInputElement> {
  rotulo: string;
  /** Mantém o rótulo para leitores de tela, mas não o desenha (ex.: busca). */
  rotuloOculto?: boolean;
  icone?: LucideIcon;
  /** Mensagem de validação exibida abaixo do campo. */
  erro?: string;
  /** Classes extras do contêiner — onde fica a borda, o fundo e a altura. */
  classeContainer?: string;
}

/**
 * Campo de texto do protótipo: ícone à esquerda dentro de um contêiner
 * arredondado. O foco é indicado pelo contêiner (`focus-within`), não pelo
 * input — ver a nota em `globals.css`.
 *
 * Repassa a `ref` ao input, então funciona direto com `register` do
 * react-hook-form.
 */
export const Campo = forwardRef<HTMLInputElement, CampoProps>(function Campo(
  { rotulo, rotuloOculto, icone: Icone, erro, classeContainer, className, id, ...props },
  ref,
) {
  const idGerado = useId();
  const idCampo = id ?? idGerado;
  const idErro = `${idCampo}-erro`;

  return (
    <div className={cn("flex flex-col", className)}>
      <label
        htmlFor={idCampo}
        className={
          rotuloOculto ? "sr-only" : "mb-1.5 text-[12.5px] font-bold tracking-wide text-tinta-media"
        }
      >
        {rotulo}
      </label>
      <div
        className={cn(
          "flex h-[50px] items-center gap-2.5 rounded-campo border-[1.5px] border-contorno-forte bg-areia-superficie px-3.5 transition-colors focus-within:border-vinho",
          erro && "border-negativo/60",
          classeContainer,
        )}
      >
        {Icone && <Icone aria-hidden className="h-[18px] w-[18px] shrink-0 text-tinta-tenue" />}
        <input
          ref={ref}
          id={idCampo}
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro ? idErro : undefined}
          className="w-full border-none bg-transparent text-[14.5px] text-tinta outline-none placeholder:text-tinta-suave"
          {...props}
        />
      </div>
      {erro && (
        <p id={idErro} className="mt-1.5 text-xs font-semibold text-negativo">
          {erro}
        </p>
      )}
    </div>
  );
});
