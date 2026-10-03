"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { DoorOpen, LogIn, LogOut, MapPin } from "lucide-react";

import {
  CheckInAtivoError,
  ForaDoRaioError,
  NenhumCheckInAtivoError,
  presencaService,
} from "@/services/presenca.service";
import { useTempoReal } from "@/hooks/use-tempo-real";
import { useAuthStore } from "@/stores/auth.store";
import { LocalizacaoError, obterLocalizacao } from "@/lib/geolocalizacao";
import {
  RAIO_MAXIMO_METROS,
  StatusPresenca,
  dataLegada,
  momentoEntrada,
  type PresencaLab,
} from "@/models/presenca";
import { DialogoCheckout } from "@/components/presenca/dialogo-checkout";
import { HistoricoPresencas } from "@/components/presenca/historico-presencas";
import { Botao } from "@/components/ui/botao";
import { Cartao } from "@/components/ui/cartao";
import { Alerta } from "@/components/ui/alerta";
import { Esqueleto } from "@/components/ui/esqueleto";
import { notificar } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

/**
 * Acima disso a posição do navegador é pouco confiável — típico de desktop,
 * que se localiza pela rede em vez de GPS. Serve só para orientar a pessoa
 * quando o check-in é recusado; não muda a regra dos 50 m.
 */
const PRECISAO_BAIXA_METROS = 100;

type Acao = "ociosa" | "localizando" | "registrando";

/**
 * Tela de presença (RF-04, RF-05; caso de uso Registrar presença). A presença
 * ativa sai do histórico em tempo real, então um check-in feito pelo app
 * Android aparece aqui sem recarregar.
 */
export function PainelPresenca() {
  const t = useTranslations("presenca");
  const formatar = useFormatter();
  const usuario = useAuthStore((s) => s.usuario);
  const uid = usuario?.id;

  const { dados, carregando, erro } = useTempoReal<PresencaLab[]>(
    (aoReceber, aoFalhar) => {
      if (!uid) {
        aoReceber([]);
        return () => {};
      }
      return presencaService.escutarHistorico(uid, aoReceber, aoFalhar);
    },
    [uid],
  );
  const [acao, setAcao] = useState<Acao>("ociosa");
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [checkoutAberto, setCheckoutAberto] = useState(false);

  const presencas = dados ?? [];
  const ativa = presencas.find((p) => p.status === StatusPresenca.PRESENTE);
  const entradaAtiva = ativa ? momentoEntrada(ativa) : undefined;
  const ativaDeOutroDia = Boolean(
    entradaAtiva && dataLegada(entradaAtiva) !== dataLegada(new Date()),
  );

  const hora = (d: Date) => formatar.dateTime(d, { hour: "2-digit", minute: "2-digit" });

  function traduzirErro(e: unknown): string {
    if (e instanceof ForaDoRaioError) {
      const base = t("erros.foraDoRaio", {
        distancia: Math.round(e.distancia),
        maximo: RAIO_MAXIMO_METROS,
      });
      return e.precisao > PRECISAO_BAIXA_METROS
        ? `${base} ${t("erros.precisaoBaixa", { precisao: Math.round(e.precisao) })}`
        : base;
    }
    if (e instanceof CheckInAtivoError) return t("erros.jaAtivo");
    if (e instanceof NenhumCheckInAtivoError) return t("erros.nenhumAtivo");
    if (e instanceof LocalizacaoError) {
      if (e.motivo === "negada") return t("erros.localizacaoNegada");
      if (e.motivo === "tempo-esgotado") return t("erros.localizacaoTempo");
      if (e.motivo === "sem-suporte") return t("erros.semSuporte");
      return t("erros.localizacaoIndisponivel");
    }
    return t("erros.inesperado");
  }

  async function checkIn() {
    if (!usuario) return;
    setErroAcao(null);
    setAcao("localizando");
    try {
      const localizacao = await obterLocalizacao();
      setAcao("registrando");
      const presenca = await presencaService.fazerCheckIn(usuario, localizacao);
      notificar(t("checkInFeito", { hora: hora(presenca.dataHoraEntrada ?? new Date()) }));
    } catch (e) {
      setErroAcao(traduzirErro(e));
    } finally {
      setAcao("ociosa");
    }
  }

  if (carregando || !uid) {
    return (
      <div className="flex flex-col gap-5">
        <Esqueleto className="h-40" />
        <Esqueleto className="h-56" />
      </div>
    );
  }

  return (
    <div className="flex max-w-[760px] flex-col gap-5">
      {erro && <Alerta>{t("erros.carregar")}</Alerta>}

      <Cartao
        como="section"
        tom="branco"
        className={cn("flex flex-col gap-5 p-6", ativa && "border-positivo/30")}
      >
        <div className="flex items-start gap-4">
          <span
            aria-hidden
            className={cn(
              "flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px]",
              ativa ? "bg-positivo/10 text-positivo" : "bg-vinho-tint text-vinho",
            )}
          >
            {ativa ? <MapPin className="h-7 w-7" /> : <DoorOpen className="h-7 w-7" />}
          </span>
          <div className="min-w-0 flex-1" aria-live="polite">
            <h2 className="text-lg font-extrabold text-tinta">
              {ativa ? t("statusPresente") : t("statusAusente")}
            </h2>
            {entradaAtiva && (
              <p className="mt-1 text-[14px] font-semibold text-tinta-suave">
                {ativaDeOutroDia
                  ? t("desdeOutroDia", {
                      data: formatar.dateTime(entradaAtiva, { day: "2-digit", month: "2-digit" }),
                      hora: hora(entradaAtiva),
                    })
                  : t("desde", { hora: hora(entradaAtiva) })}
              </p>
            )}
          </div>
        </div>

        {ativaDeOutroDia && (
          <p className="rounded-campo border border-ouro-borda bg-ouro-tint px-3.5 py-2.5 text-[13px] font-semibold text-ouro-texto">
            {t("esqueceuCheckout")}
          </p>
        )}

        {ativa ? (
          <Botao
            variante="ouro"
            tamanho="lg"
            onClick={() => setCheckoutAberto(true)}
            className="w-full sm:w-auto sm:self-start"
          >
            <LogOut aria-hidden className="h-5 w-5" />
            {t("checkOut")}
          </Botao>
        ) : (
          <Botao
            variante="primario"
            tamanho="lg"
            onClick={checkIn}
            carregando={acao !== "ociosa"}
            className="w-full sm:w-auto sm:self-start"
          >
            {acao === "ociosa" && <LogIn aria-hidden className="h-5 w-5" />}
            {acao === "localizando"
              ? t("localizando")
              : acao === "registrando"
                ? t("registrando")
                : t("checkIn")}
          </Botao>
        )}

        {erroAcao && <Alerta>{erroAcao}</Alerta>}
      </Cartao>

      <HistoricoPresencas presencas={presencas} />

      {/* Só existe com check-in aberto: sem ele não há o que confirmar, nem
          motivo para manter a escuta do checklist. */}
      {ativa && (
        <DialogoCheckout
          aberto={checkoutAberto}
          aoFechar={() => setCheckoutAberto(false)}
          usuarioId={uid}
        />
      )}
    </div>
  );
}
