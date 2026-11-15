import { getTranslations } from "next-intl/server";

import { PainelGestao } from "@/components/gestao/painel-gestao";
import { CabecalhoPagina } from "@/components/ui/cabecalho-pagina";
import { metadadosDaPagina } from "@/lib/metadados";

// Dados ao vivo do Firestore (RNF-05) — renderização dinâmica, sem pré-render estático.
export const dynamic = "force-dynamic";

/**
 * Gestão do Coordenador: estoque, equipamentos e reservas em tabelas
 * editáveis, com importação por CSV. A rota é barrada para Alunos pelo guarda
 * de rota, que lê `soCoordenador` em `lib/modulos.ts`.
 */
export default async function GestaoPage() {
  const t = await getTranslations("gestao");
  return (
    <section className="animate-entrada">
      <CabecalhoPagina titulo={t("titulo")} descricao={t("descricao")} />
      <PainelGestao />
    </section>
  );
}

export const generateMetadata = () => metadadosDaPagina("modulos.gestao.nav");
