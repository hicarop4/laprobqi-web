import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/**
 * CAMADA DE ACESSO A DADOS — contrato das configurações do laboratório
 * (coleção `configuracoes`, um documento por assunto). Por ora cobre o
 * checklist de limpeza; a pasta de documentos (RF-16) entra na Fase 6.
 */
export interface ConfiguracaoRepository {
  /**
   * Itens do checklist, a cada alteração. Recebe `null` enquanto o documento
   * não existe — quem decide o padrão provisório é o service.
   */
  escutarChecklist(aoReceber: AoReceber<string[] | null>, aoFalhar: AoFalhar): CancelarEscuta;

  /** Leitura avulsa, para validar um checklist preenchido contra a lista atual. */
  obterChecklist(): Promise<string[] | null>;

  /** Substitui a lista inteira. Escrita exclusiva do Coordenador. */
  salvarChecklist(itens: string[], atualizadoPorId: string): Promise<void>;
}
