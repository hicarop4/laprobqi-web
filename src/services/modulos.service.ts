import { repositorios } from "@/repositories";
import { ehChaveModulo } from "@/lib/modulos";
import type { ConfiguracaoRepository } from "@/repositories/configuracao.repository";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/**
 * CAMADA DE LÓGICA DE NEGÓCIO dos módulos ocultos: o Coordenador escolhe, em
 * Configurações, quais módulos somem do menu e do painel de todos — por
 * exemplo os que ainda estão "Em breve".
 */
export class ModulosService {
  constructor(
    private readonly repo: Pick<
      ConfiguracaoRepository,
      "escutarModulosOcultos" | "salvarModulosOcultos"
    > = repositorios.configuracoes,
  ) {}

  escutarOcultos = (aoReceber: AoReceber<string[]>, aoFalhar: AoFalhar): CancelarEscuta =>
    this.repo.escutarModulosOcultos((chaves) => aoReceber(chaves.filter(ehChaveModulo)), aoFalhar);

  /** Grava só chaves de módulos que existem, sem repetição. */
  async salvarOcultos(chaves: string[], coordenadorId: string): Promise<void> {
    await this.repo.salvarModulosOcultos([...new Set(chaves.filter(ehChaveModulo))], coordenadorId);
  }
}

export const modulosService = new ModulosService();
