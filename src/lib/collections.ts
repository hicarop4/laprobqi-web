/**
 * Nomes das coleções do Cloud Firestore, centralizados para evitar strings
 * mágicas espalhadas pelos repositórios. Os valores correspondem exatamente
 * às coleções já existentes no projeto Firebase em produção (RNF-11), usadas
 * pelo aplicativo Android — não devem ser renomeados.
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
} as const;
