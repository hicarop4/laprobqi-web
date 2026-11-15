import { getTranslations } from "next-intl/server";

import { PainelEquipamentos } from "@/components/equipamentos/painel-equipamentos";
import { CabecalhoPagina } from "@/components/ui/cabecalho-pagina";
import { ehStatusExibido } from "@/models/equipamento";
import { metadadosDaPagina } from "@/lib/metadados";

// Dados ao vivo do Firestore (RNF-05) — renderização dinâmica, sem pré-render estático.
export const dynamic = "force-dynamic";

/**
 * Equipamentos e reservas (RF-06 a RF-10). Server Component fino: pertence à
 * camada de apresentação (roteamento) e apenas monta a tela. A parte
 * interativa fica no Client Component {@link PainelEquipamentos}. Essa divisão
 * entre Server e Client Components é o modelo de renderização do App Router
 * descrito na metodologia.
 */
export default async function EquipamentosPage({
  searchParams,
}: {
  /** `?status=` vem do card "Equip. em uso" do início, para abrir já filtrado. */
  searchParams: Promise<{ status?: string }>;
}) {
  const t = await getTranslations("equipamentos");
  const { status } = await searchParams;
  return (
    <section className="animate-entrada">
      <CabecalhoPagina titulo={t("titulo")} descricao={t("descricao")} />
      <PainelEquipamentos filtroInicial={status && ehStatusExibido(status) ? status : undefined} />
    </section>
  );
}

export const generateMetadata = () => metadadosDaPagina("modulos.reserva.nav");
