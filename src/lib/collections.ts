/**
 * Nomes das coleções do Cloud Firestore, centralizados para evitar strings
 * mágicas espalhadas pelos repositórios. Os valores correspondem exatamente
 * às coleções já existentes no projeto Firebase em produção (RNF-11), usadas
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
  /**
   * Coleção NOVA da versão web (caso de uso "Gerenciar projetos"). Não existe
   * no projeto de produção ainda; será criada no primeiro documento gravado.
   */
  PROJETOS: "projetos",
  /** Coleção NOVA da versão web: checklists de limpeza enviados pelos membros. */
  CHECKLISTS_LIMPEZA: "checklists_limpeza",
} as const;
