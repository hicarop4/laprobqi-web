"use client";

import { useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Clock, LogOut, RefreshCw, ShieldX } from "lucide-react";

import { logout } from "@/services/auth.service";
import { useAuthStore } from "@/stores/auth.store";
import { StatusCadastro, estaAprovado } from "@/models/usuario";
import { ROTA_INICIAL } from "@/lib/redirecionamento";
import { Botao } from "@/components/ui/botao";
import { Cartao } from "@/components/ui/cartao";
import { Esqueleto } from "@/components/ui/esqueleto";

/**
 * Destino de quem está autenticado mas não tem o cadastro liberado (RF-02).
 * Fica fora do shell de propósito: sem navegação para módulos que a pessoa
 * ainda não pode usar.
 *
 * "Verificar novamente" recarrega a página, o que relê o perfil — se o
 * Coordenador tiver aprovado nesse meio-tempo, a pessoa segue para o início.
 */
export default function AguardandoAprovacaoPage() {
  const t = useTranslations("acesso");
  const tComum = useTranslations("comum");
  const router = useRouter();
  const usuario = useAuthStore((s) => s.usuario);
  const carregando = useAuthStore((s) => s.carregando);

  const liberado = usuario !== null && estaAprovado(usuario);
  useEffect(() => {
    if (liberado) router.replace(ROTA_INICIAL);
  }, [liberado, router]);

  async function sair() {
    await logout();
    router.push("/login");
  }

  const rejeitado = usuario?.status === StatusCadastro.REJEITADO;
  const Icone = rejeitado ? ShieldX : Clock;

  return (
    <main className="flex min-h-screen items-center justify-center bg-areia-superficie px-5 py-12">
      <Cartao tom="branco" className="w-full max-w-md p-8 text-center">
        <Image
          src="/logo.png"
          alt=""
          width={64}
          height={64}
          priority
          className="mx-auto h-16 w-16 object-contain"
        />

        {carregando || !usuario ? (
          <Esqueleto className="mt-6 h-32" />
        ) : (
          <>
            <span
              className={
                rejeitado
                  ? "mx-auto mt-6 flex h-12 w-12 items-center justify-center rounded-[13px] bg-vinho-tint text-vinho"
                  : "mx-auto mt-6 flex h-12 w-12 items-center justify-center rounded-[13px] bg-ouro-tint text-ouro-texto"
              }
            >
              <Icone aria-hidden className="h-6 w-6" />
            </span>
            <h1 className="mt-4 text-xl font-extrabold text-tinta">
              {t(rejeitado ? "rejeitadoTitulo" : "pendenteTitulo")}
            </h1>
            <p className="mt-2 text-[14px] font-medium leading-relaxed text-tinta-suave">
              {t(rejeitado ? "rejeitadoTexto" : "pendenteTexto")}
            </p>
            {rejeitado && usuario.motivoRejeicao && (
              <p className="mt-3 rounded-campo bg-areia-cartao px-4 py-3 text-[13.5px] font-semibold text-tinta-media">
                {t("motivo", { motivo: usuario.motivoRejeicao })}
              </p>
            )}
          </>
        )}

        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
          {!rejeitado && (
            <Botao variante="contorno" onClick={() => window.location.reload()}>
              <RefreshCw aria-hidden className="h-[18px] w-[18px]" />
              {t("verificar")}
            </Botao>
          )}
          <Botao variante="primario" onClick={sair}>
            <LogOut aria-hidden className="h-[18px] w-[18px]" />
            {tComum("sair")}
          </Botao>
        </div>
      </Cartao>
    </main>
  );
}
