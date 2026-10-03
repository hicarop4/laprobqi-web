import type { EnvioChecklist } from "@/models/checklist";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/** Dados do envio; o horário é definido pelo servidor. */
export type NovoEnvioChecklist = Omit<EnvioChecklist, "id" | "enviadoEm">;

/**
 * CAMADA DE ACESSO A DADOS — contrato dos checklists de limpeza enviados
 * (coleção `checklists_limpeza`). Envios não são editados nem apagados pelos
 * membros: são o registro do que cada um declarou.
 */
export interface EnvioChecklistRepository {
  registrar(envio: NovoEnvioChecklist): Promise<void>;

  /**
   * Envios do próprio membro a partir de `desde`, mais recentes primeiro
   * (RNF-06). O corte é feito no banco, para a leitura não crescer com o tempo.
   */
  escutarDoUsuario(
    usuarioId: string,
    desde: Date,
    aoReceber: AoReceber<EnvioChecklist[]>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta;

  /**
   * Envios de todos no intervalo `[de, ate)`, mais recentes primeiro.
   * Leitura exclusiva do Coordenador.
   */
  escutarPorPeriodo(
    de: Date,
    ate: Date,
    aoReceber: AoReceber<EnvioChecklist[]>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta;
}
