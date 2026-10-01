import { cn } from "@/lib/utils";

/** Bloco pulsante exibido enquanto os dados chegam, no lugar do conteúdo. */
export function Esqueleto({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-cartao bg-contorno-suave", className)} />;
}
