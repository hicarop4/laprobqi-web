import { getTranslations } from "next-intl/server";

import { PainelPresenca } from "@/components/presenca/painel-presenca";
import { CabecalhoPagina } from "@/components/ui/cabecalho-pagina";

export const dynamic = "force-dynamic";

/**
 * Presença no laboratório (RF-04, RF-05): check-in com validação de
 * proximidade, check-out com checklist de limpeza e histórico do usuário.
 */
export default async function PresencaPage() {
  const t = await getTranslations("presenca");
  return (
    <section className="animate-entrada">
      <CabecalhoPagina titulo={t("titulo")} descricao={t("descricao")} />
      <PainelPresenca />
    </section>
  );
}
