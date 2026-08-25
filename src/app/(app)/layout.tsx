import { ShellAplicacao } from "@/components/layout/shell-aplicacao";

/**
 * Layout das rotas autenticadas (grupo de rotas `(app)`). A navegação comum
 * vive no {@link ShellAplicacao}, que precisa ser Client Component por depender
 * do estado de autenticação e do menu retrátil. A verificação de sessão no
 * servidor é feita pelo middleware (RNF-03).
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <ShellAplicacao>{children}</ShellAplicacao>;
}
