import type { Aviso, DadosAviso } from "@/models/aviso";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/** Quem publica; o nome é conferido com o perfil pelas regras. */
export interface AutorAviso {
  id: string;
  nome: string;
}

/**
 * CAMADA DE ACESSO A DADOS — mural de avisos (`avisos`). Os horários são do
 * servidor.
 */
export interface AvisoRepository {
  /** Avisos mais recentes primeiro, até `limite` (RNF-05). */
  escutar(limite: number, aoReceber: AoReceber<Aviso[]>, aoFalhar: AoFalhar): CancelarEscuta;
  publicar(dados: DadosAviso, autor: AutorAviso): Promise<string>;
  editar(id: string, dados: DadosAviso): Promise<void>;
  excluir(id: string): Promise<void>;
}
