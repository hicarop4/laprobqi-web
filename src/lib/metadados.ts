import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

/**
 * Título da aba do navegador para uma página, no idioma da pessoa. Recebe a
 * chave completa da mensagem (ex.: `modulos.estoque.nav`, o mesmo nome do
 * menu); o layout raiz acrescenta " · LaProBqi".
 */
export async function metadadosDaPagina(chave: string): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t(chave) };
}
