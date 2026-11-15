import type { HTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/**
 * Selo de status (Disponível, Em uso, Estoque baixo...). O tom carrega o
 * significado: positivo = livre/ok, ouro = atenção ou exclusivo de
 * Coordenador, vinho = ocupado, negativo = problema, neutro = informativo.
 */
const variantesSelo = cva(
  "inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2 py-1 text-[10.5px] font-extrabold uppercase tracking-wide",
  {
    variants: {
      tom: {
        positivo: "border-positivo/25 bg-positivo/10 text-positivo",
        ouro: "border-ouro-borda bg-ouro-tint text-ouro-texto",
        vinho: "border-vinho/20 bg-vinho-tint text-vinho",
        negativo: "border-negativo/25 bg-negativo/10 text-negativo",
        neutro: "border-transparent bg-contorno text-tinta-fraca",
      },
    },
    defaultVariants: { tom: "neutro" },
  },
);

export interface SeloProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof variantesSelo> {}

export function Selo({ tom, className, ...props }: SeloProps) {
  return <span className={cn(variantesSelo({ tom }), className)} {...props} />;
}
