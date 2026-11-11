"use client";

import { useMemo, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { CalendarDays, Clock, Download, UserRound, Users } from "lucide-react";

import { presencaService } from "@/services/presenca.service";
import { useTempoReal } from "@/hooks/use-tempo-real";
import {
  DIAS_PADRAO_RELATORIO,
  MAXIMO_DIAS_RELATORIO,
  StatusPresenca,
  duracaoMinutos,
  estatisticasPresencas,
  linhasRelatorio,
  membrosDasPresencas,
  momentoEntrada,
  momentoSaida,
  type PresencaLab,
} from "@/models/presenca";
import { FUSO_LABORATORIO, dataNoLaboratorio, somarDias } from "@/models/fuso-laboratorio";
import { baixarCsv, gerarCsv } from "@/lib/csv";
import { Avatar } from "@/components/layout/selo-perfil";
import { Botao } from "@/components/ui/botao";
import { Campo } from "@/components/ui/campo";
import { Cartao } from "@/components/ui/cartao";
import { Selo } from "@/components/ui/selo";
import { Alerta } from "@/components/ui/alerta";
import { Esqueleto } from "@/components/ui/esqueleto";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { notificar } from "@/components/ui/toast";

const TODOS = "";

/**
 * CAMADA DE APRESENTAÇÃO — relatório de presenças (RF-14; caso de uso
 * Visualizar relatório de presenças), exclusivo do Coordenador. Os registros
 * são os check-ins e check-outs feitos pelo app Android; o período consulta o
 * banco, e o filtro por membro é aplicado em memória sobre o que chegou.
 */
export function RelatorioPresencas() {
  const t = useTranslations("relatorio");
  const formatar = useFormatter();
  const hoje = dataNoLaboratorio(new Date());
  const [inicio, setInicio] = useState(() => somarDias(hoje, -(DIAS_PADRAO_RELATORIO - 1)));
  const [fim, setFim] = useState(hoje);
  const [membro, setMembro] = useState(TODOS);

  // Período inválido não chega a consultar o banco: mostra o aviso e espera.
  const valido = presencaService.periodoValido(inicio, fim);
  const { dados, carregando, erro } = useTempoReal<PresencaLab[]>(
    (aoReceber, aoFalhar) => {
      if (!valido) {
        aoReceber([]);
        return () => {};
      }
      return presencaService.escutarPeriodo(inicio, fim, aoReceber, aoFalhar);
    },
    [inicio, fim, valido],
  );

  const doPeriodo = useMemo(() => dados ?? [], [dados]);
  const membros = useMemo(() => membrosDasPresencas(doPeriodo), [doPeriodo]);
  const presencas = useMemo(
    () => (membro === TODOS ? doPeriodo : doPeriodo.filter((p) => p.usuarioId === membro)),
    [doPeriodo, membro],
  );
  const { totalVisitas, membrosUnicos } = estatisticasPresencas(presencas);
  const pronto = valido && !carregando && !erro;

  const hora = (instante: Date | undefined) =>
    instante
      ? formatar.dateTime(instante, { hour: "2-digit", minute: "2-digit", timeZone: FUSO_LABORATORIO })
      : "—";

  function duracao(minutos: number | undefined) {
    if (minutos === undefined) return null;
    const horas = Math.floor(minutos / 60);
    return horas > 0
      ? t("duracao", { horas, minutos: minutos % 60 })
      : t("duracaoMinutos", { minutos });
  }

  function exportar() {
    if (presencas.length === 0) {
      notificar(t("exportarVazio"), "erro");
      return;
    }
    const csv = gerarCsv(t.raw("csv.cabecalho") as string[], linhasRelatorio(presencas));
    baixarCsv(`${t("csv.arquivo")}_${inicio}_${fim}.csv`, csv);
    notificar(t("exportado"));
  }

  return (
    <div className="flex flex-col gap-5">
      <Cartao className="flex flex-wrap items-end gap-4 p-5">
        <Campo
          type="date"
          rotulo={t("de")}
          icone={CalendarDays}
          value={inicio}
          max={fim}
          onChange={(e) => setInicio(e.target.value)}
          classeContainer="bg-white"
        />
        <Campo
          type="date"
          rotulo={t("ate")}
          icone={CalendarDays}
          value={fim}
          min={inicio}
          max={hoje}
          onChange={(e) => setFim(e.target.value)}
          classeContainer="bg-white"
        />
        <div className="flex flex-col">
          <label
            htmlFor="relatorio-membro"
            className="mb-1.5 text-[12.5px] font-bold tracking-wide text-tinta-media"
          >
            {t("membro")}
          </label>
          <select
            id="relatorio-membro"
            value={membro}
            onChange={(e) => setMembro(e.target.value)}
            className="h-[50px] min-w-[200px] rounded-campo border-[1.5px] border-contorno-forte bg-white px-3 text-[14.5px] text-tinta outline-none transition-colors focus:border-vinho"
          >
            <option value={TODOS}>{t("todos")}</option>
            {membros.map((m) => (
              <option key={m.usuarioId} value={m.usuarioId}>
                {m.nome}
              </option>
            ))}
          </select>
        </div>
        <Botao variante="contorno" onClick={exportar} disabled={!pronto} className="ml-auto">
          <Download aria-hidden className="h-[18px] w-[18px]" />
          {t("exportar")}
        </Botao>
      </Cartao>

      {!valido && <Alerta>{t("periodoInvalido", { maximo: MAXIMO_DIAS_RELATORIO })}</Alerta>}
      {erro && <Alerta>{t("erroCarregar")}</Alerta>}

      {pronto && (
        <dl className="grid gap-4 sm:grid-cols-2">
          {[
            { rotulo: t("totalVisitas"), valor: totalVisitas, icone: Clock },
            { rotulo: t("membrosUnicos"), valor: membrosUnicos, icone: Users },
          ].map(({ rotulo, valor, icone: Icone }) => (
            <div key={rotulo} className="rounded-cartao border border-contorno bg-areia-cartao p-[18px]">
              <div className="flex items-center justify-between">
                <dt className="text-[12.5px] font-bold text-tinta-suave">{rotulo}</dt>
                <span
                  aria-hidden
                  className="flex h-[34px] w-[34px] items-center justify-center rounded-[10px] bg-vinho-tint text-vinho"
                >
                  <Icone className="h-[18px] w-[18px]" />
                </span>
              </div>
              <dd className="mt-3 text-[27px] font-extrabold tracking-tight text-tinta">{valor}</dd>
            </div>
          ))}
        </dl>
      )}

      {valido && carregando && <Esqueleto className="h-48" />}

      {pronto && presencas.length === 0 && (
        <EstadoVazio icone={UserRound} titulo={t("vazio")} />
      )}

      {pronto && presencas.length > 0 && (
        <ul className="flex flex-col gap-3">
          {presencas.map((p) => {
            const entrada = momentoEntrada(p);
            const saida = momentoSaida(p);
            const nome = p.usuarioNome || p.usuarioEmail;
            return (
              <Cartao key={p.id} como="li" tom="branco" className="flex flex-wrap items-center gap-4 py-4">
                <Avatar nome={nome} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14.5px] font-extrabold text-tinta">{nome}</p>
                  <p className="text-[12.5px] font-semibold capitalize text-tinta-suave">
                    {entrada
                      ? formatar.dateTime(entrada, {
                          weekday: "short",
                          day: "2-digit",
                          month: "2-digit",
                          timeZone: FUSO_LABORATORIO,
                        })
                      : p.dataEntrada || "—"}
                    {" · "}
                    {t("horario", { entrada: hora(entrada), saida: hora(saida) })}
                  </p>
                </div>
                {/* Check-in de outro dia ainda aberto é esquecimento de check-out,
                    não alguém no laboratório há dias. */}
                {p.status === StatusPresenca.PRESENTE && p.dataEntrada === hoje ? (
                  <Selo tom="positivo">{t("presente")}</Selo>
                ) : p.status === StatusPresenca.PRESENTE ? (
                  <Selo tom="ouro">{t("semSaida")}</Selo>
                ) : (
                  duracao(duracaoMinutos(p)) && <Selo tom="neutro">{duracao(duracaoMinutos(p))}</Selo>
                )}
              </Cartao>
            );
          })}
        </ul>
      )}
    </div>
  );
}
