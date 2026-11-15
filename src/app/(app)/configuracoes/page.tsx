import { getTranslations } from "next-intl/server";

import { PainelConfiguracoes } from "@/components/configuracoes/painel-configuracoes";
import { CabecalhoPagina } from "@/components/ui/cabecalho-pagina";
import { metadadosDaPagina } from "@/lib/metadados";

export const dynamic = "force-dynamic";

/**
 * Tela de Configurações (RF-17): perfil do usuário autenticado, idioma da
 * interface e ações de conta. Segue o layout de cartões do protótipo.
 */
export default async function ConfiguracoesPage() {
  const t = await getTranslations("configuracoes");
  return (
    <section className="animate-entrada">
      <CabecalhoPagina titulo={t("titulo")} />
      <PainelConfiguracoes />
    </section>
  );
}

export const generateMetadata = () => metadadosDaPagina("navegacao.configuracoes");
