import { repositorios } from "@/repositories";
import { NivelAcesso } from "@/models/usuario";
import type { Decisor, SolicitacaoCoordenador } from "@/models/solicitacao";
import type { SolicitacaoRepository } from "@/repositories/solicitacao.repository";
import type { UsuarioRepository } from "@/repositories/usuario.repository";
import { usuarioService, type UsuarioService } from "@/services/usuario.service";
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
 * - `cadastrado`: não havia conta com o e-mail; o cadastro foi criado já como
 *   Coordenador e o link para definir a senha foi enviado — como faria o
 *   Coordenador em Membros. No Android a pessoa se cadastraria sozinha depois
 *   da aprovação, mas a web não tem autocadastro (docs/REGRAS_PENDENTES.md,
 *   item 2);
 * - `cadastrado-sem-email`: idem, mas o e-mail não saiu ("Reenviar acesso");
 * - `sem-conta`: o cadastro não pôde ser criado (e-mail inválido, por
 *   exemplo); a solicitação fica aprovada e o cadastro é feito em Membros.
 */
export type ResultadoAprovacao =
  "promovido" | "ja-coordenador" | "cadastrado" | "cadastrado-sem-email" | "sem-conta";

/**
 * CAMADA DE LÓGICA DE NEGÓCIO das solicitações de perfil Coordenador (RF-15),
 * exclusivas do Coordenador.
 */
export class SolicitacaoService {
  constructor(
    private readonly repo: SolicitacaoRepository = repositorios.solicitacoes,
    private readonly usuarios: Pick<UsuarioRepository, "buscarPorEmail"> = repositorios.usuarios,
    private readonly membros: Pick<UsuarioService, "cadastrarMembro"> = usuarioService,
  ) {}

  escutarPendentes = (
    aoReceber: AoReceber<SolicitacaoCoordenador[]>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta => this.repo.escutarPendentes(aoReceber, aoFalhar);

  /**
   * Aprova a solicitação. Quem já tem conta é promovido a Coordenador; quem
   * não tem ganha o cadastro, já como Coordenador, com o link de acesso.
   *
   * O cadastro vem antes da aprovação: se a aprovação falhar depois, a
   * solicitação continua pendente e, aprovada de novo, cai em
   * `ja-coordenador` — sem cadastro duplicado.
   */
  async aprovar(
    solicitacao: SolicitacaoCoordenador,
    decisor: Decisor,
  ): Promise<ResultadoAprovacao> {
    const usuario = await this.usuarios.buscarPorEmail(solicitacao.email);
    if (usuario) {
      const promover = usuario.nivelAcesso !== NivelAcesso.COORDENADOR;
      await this.repo.aprovar(solicitacao.id, decisor, promover ? usuario.id : null);
      return promover ? "promovido" : "ja-coordenador";
    }

    let resultado: ResultadoAprovacao;
    try {
      const { emailEnviado } = await this.membros.cadastrarMembro(
        {
          nome: solicitacao.nome || solicitacao.email,
          email: solicitacao.email,
          nivelAcesso: NivelAcesso.COORDENADOR,
        },
        decisor.id,
      );
      resultado = emailEnviado ? "cadastrado" : "cadastrado-sem-email";
    } catch (erro) {
      console.error("Cadastro do solicitante aprovado falhou:", erro);
      resultado = "sem-conta";
    }
    await this.repo.aprovar(solicitacao.id, decisor, null);
    return resultado;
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
