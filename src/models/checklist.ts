/**
 * CAMADA DE DOMÍNIO — checklist de limpeza do laboratório: as tarefas que
 * quem usou o espaço confirma antes de sair. É uma autodeclaração, então não
 * depende de localização e continua na web mesmo sem o check-in, que ficou só
 * no app Android. Documento NOVO da versão web: `configuracoes/checklist`.
 *
 * Os itens são definidos pelo Coordenador. Até ele salvar a primeira versão,
 * vale {@link CHECKLIST_PADRAO}, uma lista provisória — os itens reais ainda
 * não foram levantados com a coordenação do laboratório.
 */

/** Item com a marcação de quem preencheu o checklist. */
export interface ItemChecklist {
  item: string;
  feito: boolean;
}

/**
 * Checklist preenchido e enviado por um membro (coleção NOVA da versão web:
 * `checklists_limpeza`). Fica guardado quem preencheu, quando, e quais itens
 * confirmou — a lista em vigor naquele momento.
 */
export interface EnvioChecklist {
  id?: string;
  usuarioId: string;
  usuarioNome: string;
  usuarioEmail: string;
  itens: ItemChecklist[];
  /** Horário do servidor no envio. */
  enviadoEm?: Date;
}

/** Quantos dias de envios o membro vê na própria lista. */
export const DIAS_MEUS_ENVIOS = 30;

/** Maior período que o Coordenador consulta de uma vez (cerca de três meses). */
export const MAXIMO_DIAS_CONSULTA = 92;

/** Lista provisória, usada enquanto o Coordenador não define a do laboratório. */
export const CHECKLIST_PADRAO: readonly string[] = [
  "Bancada limpa e desinfetada",
  "Vidrarias lavadas e guardadas",
  "Reagentes guardados nos locais corretos",
  "Equipamentos usados desligados",
  "Resíduos descartados nos recipientes corretos",
];

/** Limites de edição: evitam um checklist impraticável de preencher. */
export const MAXIMO_ITENS_CHECKLIST = 20;
export const MAXIMO_CARACTERES_ITEM = 120;

/** Verdadeiro se há itens e todos foram marcados. */
export function checklistCompleto(itens: ItemChecklist[]): boolean {
  return itens.length > 0 && itens.every((i) => i.feito);
}

/**
 * Limpa a lista editada pelo Coordenador: tira espaços, descarta vazios e
 * repetidos (sem diferenciar maiúsculas). A validação de limites fica no
 * service, que precisa avisar o erro em vez de cortar em silêncio.
 */
export function normalizarItensChecklist(itens: readonly string[]): string[] {
  const vistos = new Set<string>();
  const resultado: string[] = [];
  for (const bruto of itens) {
    const item = bruto.trim().replace(/\s+/g, " ");
    const chave = item.toLocaleLowerCase("pt-BR");
    if (!item || vistos.has(chave)) continue;
    vistos.add(chave);
    resultado.push(item);
  }
  return resultado;
}
