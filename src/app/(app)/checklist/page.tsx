import { getTranslations } from "next-intl/server";

import { PainelChecklist } from "@/components/checklist/painel-checklist";
import { CabecalhoPagina } from "@/components/ui/cabecalho-pagina";
import { metadadosDaPagina } from "@/lib/metadados";

export const dynamic = "force-dynamic";

/**
 * Checklist de limpeza do laboratório: cada membro confirma as tarefas ao
 * terminar de usar o espaço, e o Coordenador acompanha os envios por período.
 */
export default async function ChecklistPage() {
  const t = await getTranslations("checklist");
  return (
    <section className="animate-entrada">
      <CabecalhoPagina titulo={t("titulo")} descricao={t("descricao")} />
      <PainelChecklist />
    </section>
  );
}

export const generateMetadata = () => metadadosDaPagina("modulos.checklist.nav");
