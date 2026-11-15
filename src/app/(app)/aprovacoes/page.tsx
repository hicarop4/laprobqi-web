import { getTranslations } from "next-intl/server";

import { ListaSolicitacoes } from "@/components/aprovacoes/lista-solicitacoes";
import { CabecalhoPagina } from "@/components/ui/cabecalho-pagina";
import { metadadosDaPagina } from "@/lib/metadados";

// Dados ao vivo do Firestore (RNF-05) — renderização dinâmica, sem pré-render estático.
export const dynamic = "force-dynamic";

/** Solicitações de perfil Coordenador (RF-15), exclusivas do Coordenador. */
export default async function AprovacoesPage() {
  const t = await getTranslations("aprovacoes");
  return (
    <section className="animate-entrada">
      <CabecalhoPagina titulo={t("titulo")} descricao={t("descricao")} />
      <ListaSolicitacoes />
    </section>
  );
}

export const generateMetadata = () => metadadosDaPagina("modulos.aprovar.nav");
