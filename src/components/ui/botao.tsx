import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Botões do protótipo. A regra de cor vem da identidade do laboratório:
 * vinho para a ação principal da tela, dourado para confirmar/salvar, contorno
 * para ações secundárias e fantasma para ações discretas (como "Sair").
 */
const variantesBotao = cva(
  "inline-flex shrink-0 items-center justify-center gap-2.5 font-extrabold transition disabled:cursor-not-allowed disabled:opacity-60",
  {
    variants: {
      variante: {
        primario: "bg-vinho text-white hover:bg-vinho-escuro",
        ouro: "bg-gradient-to-b from-ouro to-ouro-escuro text-white hover:opacity-95",
        contorno:
          "border-[1.5px] border-contorno-forte bg-white text-vinho-escuro hover:bg-areia-superficie",
        fantasma: "text-tinta-suave hover:bg-vinho-tint hover:text-vinho",
        perigo: "bg-negativo text-white hover:opacity-90",
      },
      tamanho: {
        sm: "h-9 rounded-[10px] px-3.5 text-[12.5px]",
        md: "h-12 rounded-campo px-5 text-[13.5px]",
        lg: "h-[52px] rounded-botao px-7 text-[15px] tracking-wide",
        icone: "h-[42px] w-[42px] rounded-[11px]",
      },
      larguraTotal: { true: "w-full" },
    },
    defaultVariants: { variante: "primario", tamanho: "md" },
  },
);

export interface BotaoProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof variantesBotao> {
  /** Desabilita o botão e mostra um indicador de progresso. */
  carregando?: boolean;
}

export const Botao = forwardRef<HTMLButtonElement, BotaoProps>(function Botao(
  { className, variante, tamanho, larguraTotal, carregando, disabled, children, type, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type ?? "button"}
      disabled={disabled || carregando}
      aria-busy={carregando || undefined}
      className={cn(variantesBotao({ variante, tamanho, larguraTotal }), className)}
      {...props}
    >
      {carregando && <Loader2 aria-hidden className="h-[18px] w-[18px] animate-spin" />}
      {children}
    </button>
  );
});

export { variantesBotao };
