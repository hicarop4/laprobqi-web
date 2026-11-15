import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Lista sem itens — "Nenhum equipamento encontrado", "Nenhuma solicitação
 * pendente". Vários fluxos alternativos dos casos de uso pedem exatamente esta
 * mensagem informativa.
 */
export function EstadoVazio({
  icone: Icone,
  titulo,
  descricao,
  acao,
  className,
}: {
  icone?: LucideIcon;
  titulo: string;
  descricao?: string;
  acao?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center rounded-cartao border border-contorno bg-areia-cartao px-6 py-10 text-center",
        className,
      )}
    >
      {Icone && (
        <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-[13px] bg-vinho-tint text-vinho">
          <Icone aria-hidden className="h-6 w-6" />
        </span>
      )}
      <p className="text-sm font-extrabold text-tinta-media">{titulo}</p>
      {descricao && (
        <p className="mt-1 max-w-sm text-[13px] font-semibold text-tinta-suave">{descricao}</p>
      )}
      {acao && <div className="mt-4">{acao}</div>}
    </div>
  );
}
