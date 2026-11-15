import { useAuthStore } from "@/stores/auth.store";
import type { AutorMovimentacao } from "@/models/movimentacao-estoque";

/**
 * Quem está logado, no formato que o histórico do estoque grava. As telas de
 * estoque só aparecem com sessão (`GuardaRota`); o valor vazio é só para o
 * tipo — as Security Rules recusariam um histórico sem autor.
 */
export function useAutor(): AutorMovimentacao {
  const usuario = useAuthStore((s) => s.usuario);
  return { id: usuario?.id ?? "", nome: usuario?.nome ?? "" };
}
