import { getTranslations } from "next-intl/server";

import { RelatorioPresencas } from "@/components/relatorio/relatorio-presencas";
import { CabecalhoPagina } from "@/components/ui/cabecalho-pagina";

// Dados ao vivo do Firestore (RNF-05) — renderização dinâmica, sem pré-render estático.
export const dynamic = "force-dynamic";

/**
 * Relatório de presenças (RF-14), exclusivo do Coordenador. A rota é barrada
 * para Alunos pelo guarda de rota, que lê `soCoordenador` em `lib/modulos.ts`.
 */
export default async function RelatorioPage() {
  const t = await getTranslations("relatorio");
  return (
    <section className="animate-entrada">
      <CabecalhoPagina titulo={t("titulo")} descricao={t("descricao")} />
      <RelatorioPresencas />
    </section>
  );
}
