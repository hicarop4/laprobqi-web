import { getTranslations } from "next-intl/server";

import { RelatorioLogs } from "@/components/relatorio/relatorio-logs";
import { CabecalhoPagina } from "@/components/ui/cabecalho-pagina";
import { metadadosDaPagina } from "@/lib/metadados";

// Dados ao vivo do Firestore (RNF-05) — renderização dinâmica, sem pré-render estático.
export const dynamic = "force-dynamic";

/**
 * Relatórios do Coordenador: histórico do estoque e das reservas e usos de
 * equipamentos. A rota é barrada para Alunos pelo guarda de rota, que lê
 * `soCoordenador` em `lib/modulos.ts`.
 */
export default async function RelatorioPage() {
  const t = await getTranslations("relatorio");
  return (
    <section className="animate-entrada">
      <CabecalhoPagina titulo={t("titulo")} descricao={t("descricao")} />
      <RelatorioLogs />
    </section>
  );
}

export const generateMetadata = () => metadadosDaPagina("modulos.relatorio.nav");
