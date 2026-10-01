import type { HTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/**
 * Cartões do protótipo. `areia` é o cartão de seção (Configurações, KPIs);
 * `branco` é o cartão de item em listas e grades, com sombra quente.
 */
const variantesCartao = cva("rounded-cartao border border-contorno", {
  variants: {
    tom: {
      areia: "bg-areia-cartao p-6",
      branco: "bg-white p-5 shadow-cartao",
    },
  },
  defaultVariants: { tom: "areia" },
});

export interface CartaoProps
  extends HTMLAttributes<HTMLElement>,
    VariantProps<typeof variantesCartao> {
  /** Elemento renderizado; `section` quando o cartão tem título próprio. */
  como?: "div" | "section" | "li" | "article";
}

export function Cartao({ como: Elemento = "div", tom, className, ...props }: CartaoProps) {
  return <Elemento className={cn(variantesCartao({ tom }), className)} {...props} />;
}

/** Título pequeno em caixa alta que abre cada cartão de seção. */
export function TituloCartao({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h2
      className={cn(
        "mb-4 text-xs font-extrabold uppercase tracking-[0.08em] text-tinta-fraca",
        className,
      )}
      {...props}
    />
  );
}
