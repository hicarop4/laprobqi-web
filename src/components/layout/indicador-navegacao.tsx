"use client";

import { useLinkStatus } from "next/link";
import { LoaderCircle } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Giro ao lado do link enquanto a página de destino carrega. Sem ele, o
 * clique num item do menu parecia não ter feito nada até a tela nova
 * aparecer — o App Router só troca de página quando a próxima está pronta.
 * Precisa ficar dentro do `<Link>`: é dele que `useLinkStatus` lê o estado.
 */
export function IndicadorNavegacao({ className }: { className?: string }) {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return (
    <LoaderCircle
      aria-hidden
      className={cn("h-4 w-4 shrink-0 animate-spin text-vinho", className)}
    />
  );
}
