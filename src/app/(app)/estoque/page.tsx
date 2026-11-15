import { getTranslations } from "next-intl/server";

import { PainelEstoque } from "@/components/estoque/painel-estoque";
import { CabecalhoPagina } from "@/components/ui/cabecalho-pagina";
import { metadadosDaPagina } from "@/lib/metadados";

// Dados ao vivo do Firestore (RNF-05) — renderização dinâmica, sem pré-render estático.
export const dynamic = "force-dynamic";

/**
 * Estoque de reagentes (RF-11 a RF-13). Server Component fino que só monta a
 * tela; a parte interativa fica no Client Component {@link PainelEstoque}.
 */
export default async function EstoquePage({
  searchParams,
}: {
  /**
   * `?busca=` vem da busca da barra superior, para abrir já filtrado;
   * `?visao=alertas`, do card "Estoque baixo" do início.
   */
  searchParams: Promise<{ busca?: string; visao?: string }>;
}) {
  const t = await getTranslations("estoque");
  const { busca, visao } = await searchParams;
  return (
    <section className="animate-entrada">
      <CabecalhoPagina titulo={t("titulo")} descricao={t("descricao")} />
      <PainelEstoque buscaInicial={busca ?? ""} visaoInicial={visao === "alertas" ? "alertas" : undefined} />
    </section>
  );
}

export const generateMetadata = () => metadadosDaPagina("modulos.estoque.nav");
