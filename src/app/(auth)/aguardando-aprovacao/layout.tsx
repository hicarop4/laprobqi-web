import { metadadosDaPagina } from "@/lib/metadados";

/** Só dá o título da aba: a página é Client Component e não exporta metadata. */
export const generateMetadata = () => metadadosDaPagina("acesso.pendenteTitulo");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
