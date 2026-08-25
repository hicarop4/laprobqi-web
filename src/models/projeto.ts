/**
 * CAMADA DE DOMÍNIO — entidade Projeto (coleção Firestore `projetos`).
 *
 * Coleção NOVA da versão web. No app Android o botão "Gestão de Projetos"
 * existe no menu mas está desabilitado, e foi apontado no retorno dos usuários
 * ("botões de gestão de projetos... não funcionam"). O caso de uso "Gerenciar
 * projetos" define o comportamento: o Coordenador cria, edita e exclui projetos
 * de pesquisa e associa alunos a cada um.
 *
 * Por ser coleção nova, não há risco de compatibilidade com o Android — ele
 * simplesmente a ignora.
 */
export interface Projeto {
  id?: string;
  nome: string;
  descricao: string;
  /** UIDs dos alunos associados ao projeto. */
  alunos: string[];
  dataCriacao?: Date;
}

/** Dados informados pelo Coordenador ao criar um projeto. */
export type NovoProjeto = Pick<Projeto, "nome" | "descricao"> &
  Partial<Pick<Projeto, "alunos">>;

/** Verdadeiro se o projeto tem alunos vinculados — o caso de uso exige confirmação antes de excluir. */
export function temAlunosVinculados(projeto: Projeto): boolean {
  return projeto.alunos.length > 0;
}
