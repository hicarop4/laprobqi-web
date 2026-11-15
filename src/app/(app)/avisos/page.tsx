import { getTranslations } from "next-intl/server";

import { MuralAvisos } from "@/components/avisos/mural-avisos";
import { CabecalhoPagina } from "@/components/ui/cabecalho-pagina";
import { metadadosDaPagina } from "@/lib/metadados";

// Dados ao vivo do Firestore (RNF-05) — renderização dinâmica, sem pré-render estático.
export const dynamic = "force-dynamic";

/** Mural de avisos: o Coordenador publica, todos comentam e curtem. */
export default async function AvisosPage() {
  const t = await getTranslations("avisos");
  return (
    <section className="animate-entrada">
      <CabecalhoPagina titulo={t("titulo")} descricao={t("descricao")} />
      <MuralAvisos />
    </section>
  );
}

export const generateMetadata = () => metadadosDaPagina("modulos.avisos.nav");
