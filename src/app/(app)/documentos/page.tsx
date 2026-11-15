import { getTranslations } from "next-intl/server";

import { PainelDocumentos } from "@/components/documentos/painel-documentos";
import { CabecalhoPagina } from "@/components/ui/cabecalho-pagina";
import { metadadosDaPagina } from "@/lib/metadados";

// Dados ao vivo do Firestore (RNF-05) — renderização dinâmica, sem pré-render estático.
export const dynamic = "force-dynamic";

/** POPs e manuais do laboratório (RF-10, RF-16), para todos os membros. */
export default async function DocumentosPage() {
  const t = await getTranslations("documentos");
  return (
    <section className="animate-entrada">
      <CabecalhoPagina titulo={t("titulo")} descricao={t("descricao")} />
      <PainelDocumentos />
    </section>
  );
}

export const generateMetadata = () => metadadosDaPagina("modulos.pops.nav");
