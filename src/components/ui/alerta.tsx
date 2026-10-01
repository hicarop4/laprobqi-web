import type { HTMLAttributes } from "react";
import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Mensagem em linha. `erro` é anunciado imediatamente por leitores de tela
 * (`role="alert"`); `sucesso` é anunciado sem interromper (`role="status"`).
 */
export function Alerta({
  tom = "erro",
  className,
  children,
  ...props
}: HTMLAttributes<HTMLParagraphElement> & { tom?: "erro" | "sucesso" }) {
  if (tom === "sucesso") {
    return (
      <p
        role="status"
        className={cn("flex items-center gap-2 text-[13.5px] font-bold text-positivo", className)}
        {...props}
      >
        <Check aria-hidden className="h-[18px] w-[18px] shrink-0" />
        {children}
      </p>
    );
  }
  return (
    <p
      role="alert"
      className={cn(
        "rounded-campo border border-vinho/20 bg-vinho-tint px-3.5 py-2.5 text-sm font-semibold text-vinho-escuro",
        className,
      )}
      {...props}
    >
      {children}
    </p>
  );
}
