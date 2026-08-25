import { getRequestConfig } from "next-intl/server";

/**
 * Configuração do next-intl (RNF-10 — Português/Inglês). Por ora o idioma é
 * fixado em pt-BR; a troca dinâmica de locale é integrada na fase de
 * internacionalização do cronograma. As mensagens reaproveitam as strings do
 * aplicativo Android.
 */
export const LOCALE_PADRAO = "pt-BR";

export default getRequestConfig(async () => {
  const locale = LOCALE_PADRAO;
  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
