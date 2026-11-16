"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ShieldAlert } from "lucide-react";

import { useAuthStore } from "@/stores/auth.store";
import { estaAprovado, isCoordenador } from "@/models/usuario";
import { ITEM_INICIO, moduloDaRota } from "@/lib/modulos";
import { ROTA_LOGIN } from "@/lib/redirecionamento";
import { apagarCookieSessao } from "@/lib/sessao";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { EsqueletoPagina } from "@/components/ui/esqueleto-pagina";
import { variantesBotao } from "@/components/ui/botao";

/** Tela para onde vai quem ainda não teve o cadastro liberado (RF-02). */
export const ROTA_AGUARDANDO = "/aguardando-aprovacao";

/**
 * Complementa o middleware no que ele não alcança: o perfil do usuário, que
 * mora no Firestore e não no token.
 *
 * - Sem usuário depois de carregar (perfil não pôde ser lido, sessão encerrada
 *   em outra aba) → login. O cookie é apagado antes, para o middleware não
 *   mandar a pessoa de volta para cá.
 * - Cadastro pendente ou rejeitado (RF-02) → tela de aguardando aprovação.
 * - Rota de módulo exclusivo de Coordenador acessada por Aluno (RF-03) → aviso
 *   de acesso restrito, sem renderizar a tela.
 *
 * É uma barreira de interface. A barreira real são as Security Rules (RNF-03):
 * mesmo contornando este componente, o Firestore recusa a leitura e a escrita.
 */
export function GuardaRota({ children }: { children: React.ReactNode }) {
  const t = useTranslations("acesso");
  const tComum = useTranslations("comum");
  const router = useRouter();
  const caminho = usePathname();
  const usuario = useAuthStore((s) => s.usuario);
  const carregando = useAuthStore((s) => s.carregando);

  const semSessao = !carregando && !usuario;
  const pendente = Boolean(usuario && !estaAprovado(usuario));
  const exigeCoordenador = moduloDaRota(caminho)?.soCoordenador ?? false;

  useEffect(() => {
    if (semSessao) {
      apagarCookieSessao();
      router.replace(`${ROTA_LOGIN}?next=${encodeURIComponent(caminho)}`);
    } else if (pendente) {
      router.replace(ROTA_AGUARDANDO);
    }
  }, [semSessao, pendente, caminho, router]);

  if (semSessao || pendente) return null;

  // Enquanto o Firebase restaura a sessão e o perfil, não se sabe nem quem é
  // a pessoa: nenhuma página é mostrada, só o esqueleto (em vez do fundo vazio
  // ou de uma tela montada com o perfil errado).
  if (carregando) return <EsqueletoPagina rotulo={tComum("carregando")} />;

  if (exigeCoordenador) {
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
