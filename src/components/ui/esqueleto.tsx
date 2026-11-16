import { cn } from "@/lib/utils";

/**
 * Bloco exibido enquanto os dados chegam, no lugar do conteúdo, com o brilho
 * em degradê definido em `globals.css` (`.esqueleto`).
 */
export function Esqueleto({ className }: { className?: string }) {
  return <div aria-hidden className={cn("esqueleto rounded-cartao", className)} />;
}
