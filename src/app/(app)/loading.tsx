import { getTranslations } from "next-intl/server";

import { EsqueletoPagina } from "@/components/ui/esqueleto-pagina";

/**
 * Tela provisória das rotas autenticadas. O App Router a mostra assim que o
 * link é clicado, dentro do shell (menu e barra superior continuam no lugar),
 * enquanto o servidor monta a página de destino — em vez de deixar a tela
 * anterior parada até a nova ficar pronta.
 */
export default async function Carregando() {
  const t = await getTranslations("comum");
  return <EsqueletoPagina rotulo={t("carregando")} />;
}
