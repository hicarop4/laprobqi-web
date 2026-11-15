"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { CalendarX2, Clock, Pencil, Square, X } from "lucide-react";

import {
  ForaDoPrazoError,
  ReservaDeOutroUsuarioError,
  reservaService,
} from "@/services/reserva.service";
import { UsoNaoIniciadoError, usoService } from "@/services/uso.service";
import { useTempoReal } from "@/hooks/use-tempo-real";
import { useFormatarPeriodo } from "@/hooks/use-formatar-periodo";
import { useAgora } from "@/hooks/use-agora";
import { useAuthStore } from "@/stores/auth.store";
import {
  StatusReserva,
  agruparReservas,
  podeAlterar,
  situacaoNoMomento,
  type Reserva,
} from "@/models/reserva";
import { Botao } from "@/components/ui/botao";
import { Cartao, TituloCartao } from "@/components/ui/cartao";
import { Selo } from "@/components/ui/selo";
import { Alerta } from "@/components/ui/alerta";
import { Esqueleto } from "@/components/ui/esqueleto";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { DialogoConfirmacao } from "@/components/ui/dialogo-confirmacao";
import { notificar } from "@/components/ui/toast";

type Confirmacao = { tipo: "cancelar" | "finalizar"; reserva: Reserva } | null;

/**
 * Reservas do próprio usuário (RF-08, RF-09): em andamento, próximas e as dos
 * últimos 30 dias. Alterar e cancelar só aparecem habilitados com mais de 2 h
 * para o início; o service e as regras conferem de novo.
 */
export function MinhasReservas({ aoAlterar }: { aoAlterar: (reserva: Reserva) => void }) {
  const t = useTranslations("reservas");
  const formatarPeriodo = useFormatarPeriodo();
  const usuario = useAuthStore((s) => s.usuario);
  const uid = usuario?.id;
  const [confirmacao, setConfirmacao] = useState<Confirmacao>(null);

  const { dados, carregando, erro } = useTempoReal<Reserva[]>(
    (aoReceber, aoFalhar) => {
      if (!uid) {
        aoReceber([]);
        return () => {};
      }
      return reservaService.escutarMinhas(uid, aoReceber, aoFalhar);
    },
    [uid],
  );

  const agora = useAgora();
  // Uma reserva de vários dias aparece uma vez, com o período inteiro.
  const reservas = useMemo(() => agruparReservas(dados ?? []), [dados]);
  const ativas = reservas.filter((r) => r.status === StatusReserva.ATIVA);
  const emAndamento = ativas.filter((r) => situacaoNoMomento(r, agora) === "em-andamento");
  const proximas = ativas.filter((r) => situacaoNoMomento(r, agora) === "futura");
  const historico = reservas
    .filter((r) => r.status !== StatusReserva.ATIVA || situacaoNoMomento(r, agora) === "encerrada")
    .sort((a, b) => b.horaInicio.getTime() - a.horaInicio.getTime());

  function traduzirErro(e: unknown): string {
    if (e instanceof ForaDoPrazoError) return t("erros.prazo");
    if (e instanceof ReservaDeOutroUsuarioError) return t("erros.outro");
    if (e instanceof UsoNaoIniciadoError) return t("erros.naoIniciado");
    return t("erros.inesperado");
  }

  async function confirmar(): Promise<string | void> {
    if (!confirmacao || !usuario) return;
    try {
      if (confirmacao.tipo === "cancelar") {
        await reservaService.cancelar(usuario, confirmacao.reserva);
        notificar(t("minhas.cancelada"));
      } else {
        await usoService.finalizar(usuario, confirmacao.reserva);
        notificar(t("minhas.finalizado"));
      }
    } catch (e) {
      return traduzirErro(e);
    }
  }

  if (carregando) return <Esqueleto className="h-64" />;
  if (erro) return <Alerta>{t("erros.carregar")}</Alerta>;
  if (reservas.length === 0) {
    return <EstadoVazio icone={CalendarX2} titulo={t("minhas.vazio")} />;
  }

  return (
    <div className="flex flex-col gap-5">
      {emAndamento.length > 0 && (
        <Cartao como="section" tom="branco" className="border-vinho/25 p-6">
          <TituloCartao>{t("minhas.emAndamento")}</TituloCartao>
          <ul className="flex flex-col gap-3">
            {emAndamento.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3">
                <Clock aria-hidden className="h-5 w-5 shrink-0 text-vinho" />
                <div className="min-w-0 flex-1">
                  <p className="text-[14.5px] font-extrabold text-tinta">{r.equipamentoNome}</p>
                  <p className="text-[13px] font-semibold text-tinta-suave">
                    {formatarPeriodo(r.horaInicio, r.horaFim)}
                  </p>
                </div>
                <Botao
                  variante="ouro"
                  tamanho="sm"
                  onClick={() => setConfirmacao({ tipo: "finalizar", reserva: r })}
                >
                  <Square aria-hidden className="h-4 w-4" />
                  {t("minhas.finalizar")}
                </Botao>
              </li>
            ))}
          </ul>
        </Cartao>
      )}

      <Cartao como="section">
        <TituloCartao>{t("minhas.proximas")}</TituloCartao>
        {proximas.length === 0 ? (
          <p className="text-[13px] font-semibold text-tinta-suave">{t("minhas.nenhumaProxima")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-contorno-suave">
            {proximas.map((r) => {
              const alteravel = podeAlterar(r, agora);
              return (
                <li key={r.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[14.5px] font-extrabold text-tinta">{r.equipamentoNome}</p>
                    <p className="text-[13px] font-semibold text-tinta-suave">
                      {formatarPeriodo(r.horaInicio, r.horaFim)}
                    </p>
                  </div>
                  {alteravel ? (
                    <div className="flex flex-wrap gap-2">
                      <Botao variante="contorno" tamanho="sm" onClick={() => aoAlterar(r)}>
                        <Pencil aria-hidden className="h-4 w-4" />
                        {t("minhas.alterar")}
                      </Botao>
                      <Botao
                        variante="fantasma"
                        tamanho="sm"
                        onClick={() => setConfirmacao({ tipo: "cancelar", reserva: r })}
                      >
                        <X aria-hidden className="h-4 w-4" />
                        {t("minhas.cancelar")}
                      </Botao>
                    </div>
                  ) : (
                    <span className="text-[12px] font-bold text-tinta-fraca">{t("minhas.prazo")}</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Cartao>

      {historico.length > 0 && (
        <Cartao como="section">
          <TituloCartao>{t("minhas.historico")}</TituloCartao>
          <ul className="flex flex-col divide-y divide-contorno-suave">
            {historico.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-bold text-tinta-media">{r.equipamentoNome}</p>
                  <p className="text-[12.5px] font-semibold text-tinta-suave">
                    {formatarPeriodo(r.horaInicio, r.horaFim)}
                  </p>
                </div>
                <Selo tom={r.status === StatusReserva.CANCELADA ? "neutro" : "positivo"}>
                  {/* Ativa e encerrada = o uso será fechado na próxima reconciliação. */}
                  {t(`status.${r.status === StatusReserva.ATIVA ? "FINALIZADA" : r.status}`)}
                </Selo>
              </li>
            ))}
          </ul>
        </Cartao>
      )}

      <DialogoConfirmacao
        aberto={confirmacao !== null}
        aoFechar={() => setConfirmacao(null)}
        titulo={
          confirmacao?.tipo === "finalizar" ? t("minhas.finalizarTitulo") : t("minhas.cancelarTitulo")
        }
        descricao={
          confirmacao?.tipo === "finalizar" ? t("minhas.finalizarTexto") : t("minhas.cancelarTexto")
        }
        rotuloConfirmar={
          confirmacao?.tipo === "finalizar"
            ? t("minhas.finalizarConfirmar")
            : t("minhas.cancelarConfirmar")
        }
        rotuloCancelar={t("minhas.manter")}
        perigo={confirmacao?.tipo === "cancelar"}
        aoConfirmar={confirmar}
      >
        {confirmacao && (
          <p className="rounded-campo bg-areia-cartao px-4 py-3 text-[13.5px] font-semibold text-tinta-media">
            {confirmacao.reserva.equipamentoNome} ·{" "}
            {formatarPeriodo(confirmacao.reserva.horaInicio, confirmacao.reserva.horaFim)}
          </p>
        )}
      </DialogoConfirmacao>
    </div>
  );
}
