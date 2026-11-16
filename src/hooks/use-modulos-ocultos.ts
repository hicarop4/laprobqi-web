"use client";

import { modulosService } from "@/services/modulos.service";
import { useTempoReal } from "@/hooks/use-tempo-real";

/**
 * Módulos que o Coordenador ocultou, em tempo real (RNF-05): ao salvar em
 * Configurações, o menu e o painel de todos mudam sem recarregar.
 *
 * `undefined` enquanto a lista não chega — tratar isso como "nenhum oculto"
 * faria o menu mostrar um módulo escondido e logo depois tirá-lo. Em caso de
 * erro, nenhum fica oculto (o menu completo é melhor que um menu vazio).
 */
export function useModulosOcultos(): string[] | undefined {
  const { dados, erro } = useTempoReal(modulosService.escutarOcultos, []);
  return erro ? [] : dados;
}
