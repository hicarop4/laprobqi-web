"use client";

import { useFormatter, useTranslations } from "next-intl";
import { History } from "lucide-react";

import { checklistService } from "@/services/checklist.service";
import { useTempoReal } from "@/hooks/use-tempo-real";
import type { EnvioChecklist } from "@/models/checklist";
import { Cartao, TituloCartao } from "@/components/ui/cartao";
import { Selo } from "@/components/ui/selo";
import { Alerta } from "@/components/ui/alerta";
import { Esqueleto } from "@/components/ui/esqueleto";
import { EstadoVazio } from "@/components/ui/estado-vazio";

const DIAS_HISTORICO = 30;

/** Checklists que o próprio membro enviou nos últimos 30 dias (RNF-06). */
export function MeusEnvios({ usuarioId }: { usuarioId: string }) {
  const t = useTranslations("checklist");
  const formatar = useFormatter();
  const { dados, carregando, erro } = useTempoReal<EnvioChecklist[]>(
    (aoReceber, aoFalhar) => checklistService.escutarMeusEnvios(usuarioId, aoReceber, aoFalhar),
    [usuarioId],
  );

  const limite = Date.now() - DIAS_HISTORICO * 24 * 60 * 60 * 1000;
  const recentes = (dados ?? []).filter((e) => (e.enviadoEm?.getTime() ?? 0) >= limite);

  return (
    <Cartao como="section">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <TituloCartao className="mb-0">{t("meus.titulo")}</TituloCartao>
        <span className="text-[12px] font-bold text-tinta-fraca">{t("meus.periodo")}</span>
      </div>

      {carregando && <Esqueleto className="h-24" />}
      {erro && <Alerta>{t("erros.carregarEnvios")}</Alerta>}

      {!carregando && !erro && recentes.length === 0 && (
        <EstadoVazio icone={History} titulo={t("meus.vazio")} className="border-0 bg-transparent py-6" />
      )}

      {!carregando && !erro && recentes.length > 0 && (
        <ul className="flex flex-col divide-y divide-contorno-suave">
          {recentes.map((envio) => (
            <li key={envio.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
              <span className="w-28 shrink-0 text-[13.5px] font-extrabold capitalize text-tinta">
                {envio.enviadoEm
                  ? formatar.dateTime(envio.enviadoEm, {
                      weekday: "short",
                      day: "2-digit",
                      month: "2-digit",
                    })
                  : "—"}
              </span>
              <span className="flex-1 text-[13.5px] font-semibold tabular-nums text-tinta-media">
                {envio.enviadoEm
                  ? formatar.dateTime(envio.enviadoEm, { hour: "2-digit", minute: "2-digit" })
                  : ""}
              </span>
              <Selo tom="positivo">{t("laboratorio.itens", { n: envio.itens.length })}</Selo>
            </li>
          ))}
        </ul>
      )}
    </Cartao>
  );
}
