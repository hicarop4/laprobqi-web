import type { ConfiguracaoDocumentos } from "@/models/documentos";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/**
 * CAMADA DE ACESSO A DADOS — contrato das configurações do laboratório
 * (coleção `configuracoes`, um documento por assunto): o checklist de
 * limpeza e a pasta de documentos (RF-16).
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

  /** Pasta de documentos, a cada alteração; `null` enquanto não foi configurada. */
  escutarDocumentos(
    aoReceber: AoReceber<ConfiguracaoDocumentos | null>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta;

  /** Substitui a configuração da pasta. Escrita exclusiva do Coordenador. */
  salvarDocumentos(configuracao: ConfiguracaoDocumentos): Promise<void>;
}
