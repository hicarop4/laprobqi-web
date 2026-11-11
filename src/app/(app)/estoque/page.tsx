import { getTranslations } from "next-intl/server";

import { PainelEstoque } from "@/components/estoque/painel-estoque";
import { CabecalhoPagina } from "@/components/ui/cabecalho-pagina";

// Dados ao vivo do Firestore (RNF-06) — renderização dinâmica, sem pré-render estático.
export const dynamic = "force-dynamic";

/**
 * Estoque de reagentes (RF-11 a RF-13). Server Component fino que só monta a
 * tela; a parte interativa fica no Client Component {@link PainelEstoque}.
 */
export default async function EstoquePage({
  searchParams,
}: {
  /** `?busca=` vem da busca da barra superior, para abrir já filtrado. */
  searchParams: Promise<{ busca?: string }>;
}) {
  const t = await getTranslations("estoque");
  const { busca } = await searchParams;
  return (
    <section className="animate-entrada">
      <CabecalhoPagina titulo={t("titulo")} descricao={t("descricao")} />
      <PainelEstoque buscaInicial={busca ?? ""} />
    </section>
  );
}
