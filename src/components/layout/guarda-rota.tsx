"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ShieldAlert } from "lucide-react";

import { useAuthStore } from "@/stores/auth.store";
import { estaAprovado, isCoordenador } from "@/models/usuario";
import { ITEM_INICIO, moduloDaRota } from "@/lib/modulos";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { Esqueleto } from "@/components/ui/esqueleto";
import { variantesBotao } from "@/components/ui/botao";

/** Tela para onde vai quem ainda não teve o cadastro liberado (RF-02). */
export const ROTA_AGUARDANDO = "/aguardando-aprovacao";

/**
 * Complementa o middleware no que ele não alcança: o perfil do usuário, que
 * mora no Firestore e não no token.
 *
 * - Cadastro pendente ou rejeitado (RF-02) → tela de aguardando aprovação.
 * - Rota de módulo exclusivo de Coordenador acessada por Aluno (RF-03) → aviso
 *   de acesso restrito, sem renderizar a tela.
 *
 * É uma barreira de interface. A barreira real são as Security Rules (RNF-04):
 * mesmo contornando este componente, o Firestore recusa a leitura e a escrita.
 */
export function GuardaRota({ children }: { children: React.ReactNode }) {
  const t = useTranslations("acesso");
  const router = useRouter();
  const caminho = usePathname();
  const usuario = useAuthStore((s) => s.usuario);
  const carregando = useAuthStore((s) => s.carregando);

  const pendente = Boolean(usuario && !estaAprovado(usuario));
  const exigeCoordenador = moduloDaRota(caminho)?.soCoordenador ?? false;

  useEffect(() => {
    if (pendente) router.replace(ROTA_AGUARDANDO);
  }, [pendente, router]);

  if (pendente) return null;

  if (exigeCoordenador) {
    if (carregando) return <Esqueleto className="h-64" />;
    if (!isCoordenador(usuario)) {
      return (
        <EstadoVazio
          icone={ShieldAlert}
          titulo={t("restritoTitulo")}
          descricao={t("restritoTexto")}
          acao={
            <Link href={ITEM_INICIO.href} className={variantesBotao({ variante: "contorno" })}>
              {t("voltarInicio")}
            </Link>
          }
        />
      );
    }
  }

  return <>{children}</>;
}
