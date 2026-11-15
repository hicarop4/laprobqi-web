/**
 * CAMADA DE DOMÍNIO — mural de avisos (coleção Firestore NOVA, exclusiva da
 * versão web: `avisos`). O Coordenador publica; todos os membros leem.
 *
 * O texto é markdown. Ele é guardado como foi digitado e só vira HTML na
 * hora de exibir, por um renderizador que não aceita HTML cru e filtra os
 * links (ver `components/avisos/markdown.tsx`).
 */

export const LIMITE_TITULO = 150;
export const LIMITE_CONTEUDO = 20_000;

export interface Aviso {
  id: string;
  titulo: string;
  /** Markdown. */
  conteudo: string;
  autorId: string;
  autorNome: string;
  criadoEm: Date;
  /** Presente depois da primeira edição. */
  editadoEm?: Date;
  /** Fixados aparecem no topo do mural. */
  fixado: boolean;
}

/** Texto do aviso, sem os campos que o sistema preenche. */
export interface DadosAviso {
  titulo: string;
  conteudo: string;
  fixado: boolean;
}

/** Ordem do mural: fixados primeiro, depois do mais novo para o mais antigo. */
export function ordenarAvisos(avisos: Aviso[]): Aviso[] {
  return [...avisos].sort(
    (a, b) => Number(b.fixado) - Number(a.fixado) || b.criadoEm.getTime() - a.criadoEm.getTime(),
  );
}
