"use client";

import { modulosService } from "@/services/modulos.service";
import { useTempoReal } from "@/hooks/use-tempo-real";

/**
 * Módulos que o Coordenador ocultou, em tempo real (RNF-05): ao salvar em
 * Configurações, o menu e o painel de todos mudam sem recarregar.
 */
export function useModulosOcultos(): string[] {
  return useTempoReal(modulosService.escutarOcultos, []).dados ?? [];
}
