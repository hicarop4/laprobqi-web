import { getTranslations } from "next-intl/server";

import { Esqueleto } from "@/components/ui/esqueleto";

/**
 * Tela provisória das rotas autenticadas. O App Router a mostra assim que o
 * link é clicado, dentro do shell (menu e barra superior continuam no lugar),
 * enquanto o servidor monta a página de destino — em vez de deixar a tela
 * anterior parada até a nova ficar pronta.
 */
export default async function Carregando() {
  const t = await getTranslations("comum");
  return (
    <section role="status" aria-live="polite" className="animate-entrada">
      <span className="sr-only">{t("carregando")}</span>
      <Esqueleto className="h-8 w-64 max-w-full" />
      <Esqueleto className="mt-3 h-4 w-96 max-w-full" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <Esqueleto key={i} className="h-36" />
        ))}
      </div>
    </section>
  );
}
