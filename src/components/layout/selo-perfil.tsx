import { Shield } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Selo dourado que identifica o perfil Coordenador, como no protótipo. Aparece
 * no cabeçalho, nas configurações e nos módulos exclusivos (RF-03).
 */
export function SeloPerfil({
  rotulo = "COORDENADOR",
  className,
}: {
  rotulo?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border border-ouro-borda bg-ouro-tint px-2.5 py-1.5",
        className,
      )}
    >
      <Shield aria-hidden className="h-3.5 w-3.5 text-ouro-texto" />
      <span className="text-[11px] font-extrabold tracking-wide text-ouro-texto">
        {rotulo}
      </span>
    </span>
  );
}

/** Iniciais do nome, para o avatar circular do protótipo. */
export function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  const primeira = partes[0]![0] ?? "";
  const ultima = partes.length > 1 ? (partes[partes.length - 1]![0] ?? "") : "";
  return (primeira + ultima).toUpperCase();
}

/** Avatar circular com gradiente vinho e as iniciais do usuário. */
export function Avatar({ nome, className }: { nome: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex items-center justify-center rounded-full bg-gradient-to-br from-vinho to-vinho-escuro font-extrabold text-white",
        className ?? "h-10 w-10 text-sm",
      )}
    >
      {iniciais(nome)}
    </span>
  );
}
