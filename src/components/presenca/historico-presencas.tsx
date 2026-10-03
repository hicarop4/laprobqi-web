"use client";

import { useFormatter, useTranslations } from "next-intl";
import { History } from "lucide-react";

import {
  StatusPresenca,
  momentoEntrada,
  momentoSaida,
  type PresencaLab,
} from "@/models/presenca";
import { Cartao, TituloCartao } from "@/components/ui/cartao";
import { Selo } from "@/components/ui/selo";
import { EstadoVazio } from "@/components/ui/estado-vazio";

/** Mesmo recorte do app Android: o histórico mostra os últimos 30 dias (RF-05). */
const DIAS_HISTORICO = 30;

/** Duração em horas e minutos, ou `undefined` se faltar algum dos horários. */
function duracao(entrada?: Date, saida?: Date): { horas: number; minutos: number } | undefined {
  if (!entrada || !saida) return undefined;
  const total = Math.max(0, Math.round((saida.getTime() - entrada.getTime()) / 60_000));
  return { horas: Math.floor(total / 60), minutos: total % 60 };
}

/** Histórico de presenças do usuário autenticado (RF-05). */
export function HistoricoPresencas({ presencas }: { presencas: PresencaLab[] }) {
  const t = useTranslations("presenca.historico");
  const formatar = useFormatter();

  const limite = Date.now() - DIAS_HISTORICO * 24 * 60 * 60 * 1000;
  const recentes = presencas.filter((p) => (momentoEntrada(p)?.getTime() ?? 0) >= limite);

  const hora = (d?: Date) => (d ? formatar.dateTime(d, { hour: "2-digit", minute: "2-digit" }) : "—");

  return (
    <Cartao como="section">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <TituloCartao className="mb-0">{t("titulo")}</TituloCartao>
        <span className="text-[12px] font-bold text-tinta-fraca">{t("periodo")}</span>
      </div>

      {recentes.length === 0 ? (
        <EstadoVazio icone={History} titulo={t("vazio")} className="border-0 bg-transparent py-6" />
      ) : (
        <ul className="flex flex-col divide-y divide-contorno-suave">
          {recentes.map((p) => {
            const entrada = momentoEntrada(p);
            const saida = momentoSaida(p);
            const tempo = duracao(entrada, saida);
            const ativa = p.status === StatusPresenca.PRESENTE;
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <span className="w-28 shrink-0 text-[13.5px] font-extrabold capitalize text-tinta">
                  {entrada
                    ? formatar.dateTime(entrada, { weekday: "short", day: "2-digit", month: "2-digit" })
                    : "—"}
                </span>
                <span className="flex-1 text-[13.5px] font-semibold tabular-nums text-tinta-media">
                  <span className="sr-only">{t("entrada")}: </span>
                  {hora(entrada)}
                  {" – "}
                  <span className="sr-only">{t("saida")}: </span>
                  {ativa ? "…" : hora(saida)}
                </span>
                {ativa ? (
                  <Selo tom="positivo">{t("emAndamento")}</Selo>
                ) : tempo ? (
                  <span className="text-[12.5px] font-bold tabular-nums text-tinta-suave">
                    {t("duracao", tempo)}
                  </span>
                ) : (
                  <span className="text-[12.5px] font-bold text-tinta-fraca">{t("semSaida")}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Cartao>
  );
}
