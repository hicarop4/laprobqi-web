/**
 * Tipos das assinaturas em tempo real (RNF-05). Ficam aqui, e não importados do
 * Firebase, para que as interfaces de repositório continuem sem depender do
 * banco (RNF-07): um repositório em memória, nos testes, assina do mesmo jeito.
 */

/** Recebe a versão mais recente dos dados a cada alteração no banco. */
export type AoReceber<T> = (dados: T) => void;

/** Recebe a falha da assinatura (permissão negada, rede, configuração). */
export type AoFalhar = (erro: Error) => void;

/** Encerra a assinatura. Deve ser chamado quando a tela sai de cena. */
export type CancelarEscuta = () => void;
