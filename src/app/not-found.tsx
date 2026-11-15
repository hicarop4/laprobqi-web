import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { SearchX } from "lucide-react";

import { ITEM_INICIO } from "@/lib/modulos";
import { variantesBotao } from "@/components/ui/botao";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { Logo } from "@/components/layout/logo";

/** Endereço que não existe. Substitui o 404 genérico do Next. */
export default async function NaoEncontrada() {
  const t = await getTranslations("erroPagina");
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-areia-superficie px-5 py-12">
      <Logo tamanho={64} prioridade />
      <EstadoVazio
        icone={SearchX}
        titulo={t("naoEncontradaTitulo")}
        descricao={t("naoEncontradaTexto")}
        className="w-full max-w-lg"
        acao={
          <Link href={ITEM_INICIO.href} className={variantesBotao({ variante: "primario" })}>
            {t("voltarInicio")}
          </Link>
        }
      />
    </main>
  );
}
