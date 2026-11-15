import { repositorios } from "@/repositories";
import { urlExternaSegura } from "@/lib/url-segura";
import { dataHoraDoAndroid, type ConfiguracaoDocumentos } from "@/models/documentos";
import type { ConfiguracaoRepository } from "@/repositories/configuracao.repository";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/** Link vazio ou que não começa com http(s) (caso de uso Configurar documentos, fluxo 2a). */
export class LinkPastaInvalidoError extends Error {
  constructor() {
    super("O link da pasta precisa começar com http:// ou https://.");
    this.name = "LinkPastaInvalidoError";
  }
}

/**
 * CAMADA DE LÓGICA DE NEGÓCIO da pasta de documentos (RF-16): todos os
 * membros leem, só o Coordenador configura.
 */
export class DocumentosService {
  constructor(
    private readonly repo: Pick<
      ConfiguracaoRepository,
      "escutarDocumentos" | "salvarDocumentos"
    > = repositorios.configuracoes,
  ) {}

  escutar = (
    aoReceber: AoReceber<ConfiguracaoDocumentos | null>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta => this.repo.escutarDocumentos(aoReceber, aoFalhar);

  /**
   * Grava o link e as instruções, com data e autor no formato do Android. O
   * link vira `href` para todos os membros, por isso só http(s) — mesma
   * validação do Android, mais a de `url-segura.ts`.
   *
   * @throws {LinkPastaInvalidoError}
   */
  async salvar(
    dados: { url: string; instrucoes: string },
    emailCoordenador: string,
    agora: Date = new Date(),
  ): Promise<void> {
    const url = urlExternaSegura(dados.url);
    if (!url) throw new LinkPastaInvalidoError();
    await this.repo.salvarDocumentos({
      urlPastaGoogleDrive: url,
      instrucoes: dados.instrucoes.trim(),
      ultimaAtualizacao: dataHoraDoAndroid(agora),
      atualizadoPor: emailCoordenador,
    });
  }
}

export const documentosService = new DocumentosService();
