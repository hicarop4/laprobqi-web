/**
 * CAMADA DE DOMÍNIO — checklist de limpeza do check-out (caso de uso
 * Registrar presença). Documento NOVO da versão web: `configuracoes/checklist`.
 *
 * Os itens são definidos pelo Coordenador. Até ele salvar a primeira versão,
 * vale {@link CHECKLIST_PADRAO}, uma lista provisória — os itens reais ainda
 * não foram levantados com a coordenação do laboratório.
 */

/** Item como fica gravado no check-out. */
export interface ItemChecklist {
  item: string;
  feito: boolean;
}

/** Lista provisória, usada enquanto o Coordenador não define a do laboratório. */
export const CHECKLIST_PADRAO: readonly string[] = [
  "Bancada limpa e desinfetada",
  "Vidrarias lavadas e guardadas",
  "Reagentes guardados nos locais corretos",
  "Equipamentos usados desligados",
  "Resíduos descartados nos recipientes corretos",
];

/** Limites de edição: evitam um checklist impraticável de cumprir no check-out. */
export const MAXIMO_ITENS_CHECKLIST = 20;
export const MAXIMO_CARACTERES_ITEM = 120;

/** Verdadeiro se há itens e todos foram marcados — condição para o check-out. */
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
