import {
  BarChart3,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  FileText,
  FlaskConical,
  FolderOpen,
  Home,
  Star,
  UserCheck,
  Users,
  type LucideIcon,
} from "lucide-react";

/**
 * Módulos do sistema, conforme a grade do protótipo. Os textos ficam nas
 * mensagens de tradução (RNF-10), não aqui. Fonte única usada tanto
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
  /**
   * Identificador e chave das mensagens em `messages/*.json`:
   * `modulos.<chave>.titulo`, `.nav` (rótulo curto da lateral) e `.descricao`.
   */
  chave: ChaveModulo;
  href: string;
  icone: LucideIcon;
  /** Exclusivo do perfil Coordenador (RF-03). */
  soCoordenador?: boolean;
  disponivel: boolean;
}

export type ChaveModulo =
  | "checklist"
  | "estoque"
  | "reserva"
  | "registros"
  | "pops"
  | "pontos"
  | "projetos"
  | "membros"
  | "aprovar"
  | "relatorio";

export const MODULOS: Modulo[] = [
  {
    // Ocupa o lugar da Presença: o check-in ficou só no Android, mas o
    // checklist de limpeza é uma autodeclaração e continua na web.
    chave: "checklist",
    href: "/checklist",
    icone: ClipboardCheck,
    disponivel: true,
  },
  {
    chave: "estoque",
    href: "/estoque",
    icone: FlaskConical,
    disponivel: false,
  },
  {
    chave: "reserva",
    href: "/equipamentos",
    icone: CalendarDays,
    disponivel: true,
  },
  {
    chave: "registros",
    href: "/registros",
    icone: ClipboardList,
    disponivel: false,
  },
  {
    chave: "pops",
    href: "/documentos",
    icone: FileText,
    disponivel: false,
  },
  {
    // Placeholder também no Android, e sem RF no TCC: fica "Em breve" de
    // propósito, registrado como trabalho futuro.
    chave: "pontos",
    href: "/pontos",
    icone: Star,
    disponivel: false,
  },
  {
    chave: "projetos",
    href: "/projetos",
    icone: FolderOpen,
    soCoordenador: true,
    disponivel: false,
  },
  {
    // Não está no protótipo: nasceu da decisão de que só o Coordenador
    // cadastra membros (não há autocadastro na web).
    chave: "membros",
    href: "/membros",
    icone: Users,
    soCoordenador: true,
    disponivel: true,
  },
  {
    chave: "aprovar",
    href: "/aprovacoes",
    icone: UserCheck,
    soCoordenador: true,
    disponivel: false,
  },
  {
    chave: "relatorio",
    href: "/relatorio",
    icone: BarChart3,
    soCoordenador: true,
    disponivel: false,
  },
];

/** Item "Início" da navegação lateral, que não é um módulo da grade. */
export const ITEM_INICIO = {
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

/** Módulo a que pertence a rota atual, para saber se ela é exclusiva de Coordenador. */
export function moduloDaRota(caminho: string): Modulo | undefined {
  return MODULOS.find((m) => caminho === m.href || caminho.startsWith(`${m.href}/`));
}
