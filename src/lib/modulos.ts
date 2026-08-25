import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  Clock,
  FileText,
  FlaskConical,
  FolderOpen,
  Home,
  UserCheck,
  type LucideIcon,
} from "lucide-react";

/**
 * Módulos do sistema, conforme a grade do protótipo. Fonte única usada tanto
 * pela navegação lateral quanto pela grade do painel inicial, para os dois não
 * saírem de sincronia.
 *
 * `disponivel: false` marca o que ainda não foi implementado. A interface
 * mostra esses itens como "Em breve", sem torná-los clicáveis — o retorno dos
 * usuários do app Android registrou justamente a confusão de botões que
 * existem mas não fazem nada. Conforme cada módulo for entregue, basta virar a
 * flag.
 */
export interface Modulo {
  chave: string;
  titulo: string;
  /** Rótulo curto para a navegação lateral. */
  rotuloNav: string;
  descricao: string;
  href: string;
  icone: LucideIcon;
  /** Exclusivo do perfil Coordenador (RF-03). */
  soCoordenador?: boolean;
  disponivel: boolean;
}

export const MODULOS: Modulo[] = [
  {
    chave: "presenca",
    titulo: "Presença",
    rotuloNav: "Presença",
    descricao: "Check-in e check-out no laboratório",
    href: "/presenca",
    icone: Clock,
    disponivel: false,
  },
  {
    chave: "estoque",
    titulo: "Estoque de Reagentes",
    rotuloNav: "Estoque",
    descricao: "Inventário, entradas e alertas de validade",
    href: "/estoque",
    icone: FlaskConical,
    disponivel: false,
  },
  {
    chave: "reserva",
    titulo: "Reservar Equipamento",
    rotuloNav: "Reservas",
    descricao: "Agende e gerencie reservas",
    href: "/equipamentos",
    icone: CalendarDays,
    disponivel: true,
  },
  {
    chave: "registros",
    titulo: "Registros de Uso",
    rotuloNav: "Registros",
    descricao: "Histórico de uso dos equipamentos",
    href: "/registros",
    icone: ClipboardList,
    disponivel: false,
  },
  {
    chave: "pops",
    titulo: "POPs e Guias",
    rotuloNav: "POPs e Guias",
    descricao: "Documentos técnicos e manuais",
    href: "/documentos",
    icone: FileText,
    disponivel: false,
  },
  {
    chave: "projetos",
    titulo: "Gerenciar Projetos",
    rotuloNav: "Projetos",
    descricao: "Projetos de pesquisa e equipes",
    href: "/projetos",
    icone: FolderOpen,
    soCoordenador: true,
    disponivel: false,
  },
  {
    chave: "aprovar",
    titulo: "Aprovar Cadastros",
    rotuloNav: "Aprovações",
    descricao: "Solicitações de acesso pendentes",
    href: "/aprovacoes",
    icone: UserCheck,
    soCoordenador: true,
    disponivel: false,
  },
  {
    chave: "relatorio",
    titulo: "Relatório de Presenças",
    rotuloNav: "Relatórios",
    descricao: "Estatísticas e exportação CSV",
    href: "/relatorio",
    icone: BarChart3,
    soCoordenador: true,
    disponivel: false,
  },
];

/** Item "Início" da navegação lateral, que não é um módulo da grade. */
export const ITEM_INICIO = {
  rotuloNav: "Início",
  href: "/inicio",
  icone: Home,
} as const;

/**
 * Módulos visíveis para o perfil informado (RF-03). Alunos não veem sequer a
 * existência das funções de Coordenador — a proteção real fica nas Security
 * Rules do Firestore (RNF-04); esconder aqui é só para não oferecer o que a
 * pessoa não pode fazer.
 */
export function modulosVisiveis(ehCoordenador: boolean): Modulo[] {
  return MODULOS.filter((m) => !m.soCoordenador || ehCoordenador);
}
