import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";

import { FUSO_LABORATORIO } from "@/models/fuso-laboratorio";
import { COOKIE_IDIOMA, IDIOMA_PADRAO, ehIdioma } from "./idiomas";

/**
 * Configuração do next-intl (RNF-10 — Português/Inglês). O idioma vem do
 * cookie gravado em Configurações (RF-17); sem cookie, ou com um valor
 * desconhecido, vale o português. Não há prefixo de idioma na URL: as rotas são
 * as mesmas nos dois idiomas, como no app Android.
 *
 * Datas e horas são exibidas no fuso do laboratório, não no do computador:
 * um check-in às 8h em Viçosa aparece como 8h para qualquer pessoa.
 */
export default getRequestConfig(async () => {
  const valor = (await cookies()).get(COOKIE_IDIOMA)?.value;
  const locale = ehIdioma(valor) ? valor : IDIOMA_PADRAO;
  return {
    locale,
    timeZone: FUSO_LABORATORIO,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
