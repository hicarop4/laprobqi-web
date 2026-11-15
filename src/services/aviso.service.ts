import { repositorios } from "@/repositories";
import {
  LIMITE_CONTEUDO,
  LIMITE_TITULO,
  ordenarAvisos,
  type Aviso,
  type DadosAviso,
} from "@/models/aviso";
import { isCoordenador, type Usuario } from "@/models/usuario";
import type { AvisoRepository } from "@/repositories/aviso.repository";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/** Quantos avisos o mural carrega: os mais recentes (e os fixados entre eles). */
export const LIMITE_MURAL = 50;

export type MotivoAvisoInvalido =
  | "titulo-vazio"
  | "titulo-longo"
  | "conteudo-vazio"
  | "conteudo-longo";

export class AvisoInvalidoError extends Error {
  constructor(readonly motivo: MotivoAvisoInvalido) {
    super(`Aviso inválido: ${motivo}.`);
    this.name = "AvisoInvalidoError";
  }
}

/** Ação reservada ao Coordenador. */
export class SemPermissaoAvisoError extends Error {
  constructor() {
    super("Sem permissão para esta ação no mural.");
    this.name = "SemPermissaoAvisoError";
  }
}

function validarAviso(dados: DadosAviso): DadosAviso {
  const titulo = dados.titulo.trim();
  const conteudo = dados.conteudo.trim();
  if (!titulo) throw new AvisoInvalidoError("titulo-vazio");
  if (titulo.length > LIMITE_TITULO) throw new AvisoInvalidoError("titulo-longo");
  if (!conteudo) throw new AvisoInvalidoError("conteudo-vazio");
  if (conteudo.length > LIMITE_CONTEUDO) throw new AvisoInvalidoError("conteudo-longo");
  return { titulo, conteudo, fixado: dados.fixado };
}

/**
 * CAMADA DE LÓGICA DE NEGÓCIO — mural de avisos. Só o Coordenador publica,
 * edita, fixa e apaga avisos; os outros membros leem. As Security
 * Rules repetem essas regras: a checagem daqui é para a interface responder
 * na hora, não a barreira de segurança.
 */
export class AvisoService {
  constructor(private readonly repo: AvisoRepository = repositorios.avisos) {}

  /** Mural pronto para exibir: fixados no topo, depois os mais novos. */
  escutar = (aoReceber: AoReceber<Aviso[]>, aoFalhar: AoFalhar): CancelarEscuta =>
    this.repo.escutar(LIMITE_MURAL, (avisos) => aoReceber(ordenarAvisos(avisos)), aoFalhar);

  /**
   * @throws {SemPermissaoAvisoError}
   * @throws {AvisoInvalidoError}
   */
  async publicar(usuario: Usuario, dados: DadosAviso): Promise<string> {
    if (!isCoordenador(usuario)) throw new SemPermissaoAvisoError();
    return this.repo.publicar(validarAviso(dados), { id: usuario.id, nome: usuario.nome });
  }

  /**
   * @throws {SemPermissaoAvisoError}
   * @throws {AvisoInvalidoError}
   */
  async editar(usuario: Usuario, id: string, dados: DadosAviso): Promise<void> {
    if (!isCoordenador(usuario)) throw new SemPermissaoAvisoError();
    await this.repo.editar(id, validarAviso(dados));
  }

  /** @throws {SemPermissaoAvisoError} */
  async excluir(usuario: Usuario, id: string): Promise<void> {
    if (!isCoordenador(usuario)) throw new SemPermissaoAvisoError();
    await this.repo.excluir(id);
  }
}

export const avisoService = new AvisoService();
