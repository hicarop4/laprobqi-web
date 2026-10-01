import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";

import { COOKIE_IDIOMA, IDIOMA_PADRAO, ehIdioma } from "./idiomas";

/**
 * Configuração do next-intl (RNF-10 — Português/Inglês). O idioma vem do
 * cookie gravado em Configurações (RF-17); sem cookie, ou com um valor
 * desconhecido, vale o português. Não há prefixo de idioma na URL: as rotas são
 * as mesmas nos dois idiomas, como no app Android.
 */
export default getRequestConfig(async () => {
  const valor = (await cookies()).get(COOKIE_IDIOMA)?.value;
  const locale = ehIdioma(valor) ? valor : IDIOMA_PADRAO;
  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
