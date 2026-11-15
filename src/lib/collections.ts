/**
 * Nomes das coleções do Cloud Firestore, centralizados para evitar strings
 * mágicas espalhadas pelos repositórios. Os valores correspondem exatamente
 * às coleções já existentes no projeto Firebase em produção (RNF-10), usadas
 * pelo aplicativo Android — não devem ser renomeados. As marcadas como novas
 * são exclusivas da versão web e não afetam o Android.
 */
export const COLECOES = {
  USUARIOS: "usuarios",
  EQUIPAMENTOS: "equipamentos",
  RESERVAS: "reservas",
  REGISTROS_USO: "registros_uso",
  PRESENCAS_LAB: "presencas_lab",
  PRODUTOS: "produtos",
  SOLICITACOES_COORDENADOR: "solicitacoes_coordenador",
  LOGS_RESERVAS: "logs_reservas",
  CONFIGURACOES: "configuracoes",
  /** Coleção NOVA da versão web: checklists de limpeza enviados pelos membros. */
  CHECKLISTS_LIMPEZA: "checklists_limpeza",
  /**
   * Coleção NOVA da versão web: contas de convites cancelados, indexadas pelo
   * e-mail, para o Coordenador poder cadastrar a mesma pessoa de novo.
   */
  CONVITES_CANCELADOS: "convites_cancelados",
  /**
   * Coleção NOVA da versão web: histórico das quantidades do estoque
   * (cadastro, entrada, saída, ajuste e exclusão), lido no relatório.
   */
  MOVIMENTACOES_ESTOQUE: "movimentacoes_estoque",
  /**
   * Coleção NOVA da versão web: mural de avisos do Coordenador, com a
   * subcoleção `comentarios` em cada aviso.
   */
  AVISOS: "avisos",
} as const;
