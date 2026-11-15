import type { ConfiguracaoDocumentos } from "@/models/documentos";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/**
 * CAMADA DE ACESSO A DADOS — contrato das configurações do laboratório
 * (coleção `configuracoes`, um documento por assunto): o checklist de
 * limpeza, a pasta de documentos (RF-16) e os módulos ocultos.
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

  /**
   * Chaves dos módulos que o Coordenador ocultou do menu e do painel, a cada
   * alteração. Lista vazia enquanto ninguém ocultou nada.
   */
  escutarModulosOcultos(aoReceber: AoReceber<string[]>, aoFalhar: AoFalhar): CancelarEscuta;

  /** Substitui a lista de módulos ocultos. Escrita exclusiva do Coordenador. */
  salvarModulosOcultos(chaves: string[], atualizadoPorId: string): Promise<void>;
}
