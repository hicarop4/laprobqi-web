import { repositorios } from "@/repositories";
import { NivelAcesso } from "@/models/usuario";
import type { Decisor, SolicitacaoCoordenador } from "@/models/solicitacao";
import type { SolicitacaoRepository } from "@/repositories/solicitacao.repository";
import type { UsuarioRepository } from "@/repositories/usuario.repository";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/** Rejeição sem motivo (caso de uso Aprovar cadastro de usuário, fluxo 4a). */
export class MotivoObrigatorioError extends Error {
  constructor() {
    super("Informe o motivo da rejeição.");
    this.name = "MotivoObrigatorioError";
  }
}

/**
 * O que aconteceu com o perfil ao aprovar:
 * - `promovido`: a pessoa tinha conta de Aluno e passou a Coordenador;
 * - `ja-coordenador`: já era Coordenador, nada mudou no perfil;
 * - `sem-conta`: não há conta com o e-mail; a solicitação fica aprovada, e o
 *   Coordenador cadastra a pessoa em Membros, já com o perfil Coordenador. O
 *   autocadastro do Android, que consultaria a aprovação, é barrado pelas
 *   regras da web (docs/REGRAS_PENDENTES.md, item 2).
 */
export type ResultadoAprovacao = "promovido" | "ja-coordenador" | "sem-conta";

/**
 * CAMADA DE LÓGICA DE NEGÓCIO das solicitações de perfil Coordenador (RF-15),
 * exclusivas do Coordenador.
 */
export class SolicitacaoService {
  constructor(
    private readonly repo: SolicitacaoRepository = repositorios.solicitacoes,
    private readonly usuarios: Pick<UsuarioRepository, "buscarPorEmail"> = repositorios.usuarios,
  ) {}

  escutarPendentes = (
    aoReceber: AoReceber<SolicitacaoCoordenador[]>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta => this.repo.escutarPendentes(aoReceber, aoFalhar);

  /** Aprova e, se houver conta com o e-mail, promove o perfil a Coordenador. */
  async aprovar(solicitacao: SolicitacaoCoordenador, decisor: Decisor): Promise<ResultadoAprovacao> {
    const usuario = await this.usuarios.buscarPorEmail(solicitacao.email);
    const promover = usuario !== null && usuario.nivelAcesso !== NivelAcesso.COORDENADOR;
    await this.repo.aprovar(solicitacao.id, decisor, promover ? usuario.id : null);
    if (!usuario) return "sem-conta";
    return promover ? "promovido" : "ja-coordenador";
  }

  /**
   * Rejeita com o motivo registrado; o perfil do solicitante não muda.
   *
   * @throws {MotivoObrigatorioError}
   */
  async rejeitar(
    solicitacao: SolicitacaoCoordenador,
    decisor: Decisor,
    motivo: string,
  ): Promise<void> {
    const texto = motivo.trim();
    if (!texto) throw new MotivoObrigatorioError();
    await this.repo.rejeitar(solicitacao.id, decisor, texto);
  }
}

export const solicitacaoService = new SolicitacaoService();
