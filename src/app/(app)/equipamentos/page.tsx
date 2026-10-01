import { getTranslations } from "next-intl/server";

import { ListaEquipamentos } from "@/components/equipamentos/lista-equipamentos";
import { CabecalhoPagina } from "@/components/ui/cabecalho-pagina";

// Dados ao vivo do Firestore (RNF-06) — renderização dinâmica, sem pré-render estático.
export const dynamic = "force-dynamic";

/**
 * Página de equipamentos (RF-06). Server Component fino: pertence à camada de
 * apresentação (roteamento) e apenas monta a tela. A parte interativa (busca,
 * carregamento dos dados) fica no Client Component {@link ListaEquipamentos}.
 * Essa divisão entre Server e Client Components é o modelo de renderização do
 * App Router descrito na metodologia.
 */
export default async function EquipamentosPage() {
  const t = await getTranslations("equipamentos");
  return (
    <section className="animate-entrada">
      <CabecalhoPagina titulo={t("titulo")} descricao={t("descricao")} />
      <ListaEquipamentos />
    </section>
  );
}
