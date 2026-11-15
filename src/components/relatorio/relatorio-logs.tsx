"use client";

import { useMemo, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { CalendarDays, Download, FileClock } from "lucide-react";

import { relatorioService } from "@/services/relatorio.service";
import { useTempoReal } from "@/hooks/use-tempo-real";
import { DIAS_PADRAO_RELATORIO, MAXIMO_DIAS_RELATORIO } from "@/models/relatorio";
import {
  TipoMovimentacao,
  variacao,
  type MovimentacaoEstoque,
} from "@/models/movimentacao-estoque";
import { StatusLogReserva, type LogReserva } from "@/models/log-reserva";
import { FUSO_LABORATORIO, dataNoLaboratorio, somarDias } from "@/models/fuso-laboratorio";
import { baixarCsv, gerarCsv, type CelulaCsv } from "@/lib/csv";
import { useFormatarQuantidade } from "@/components/estoque/cartao-produto";
import { Abas, idAba } from "@/components/ui/abas";
import { Botao } from "@/components/ui/botao";
import { Campo } from "@/components/ui/campo";
import { Cartao } from "@/components/ui/cartao";
import { Selo, type SeloProps } from "@/components/ui/selo";
import { Alerta } from "@/components/ui/alerta";
import { Esqueleto } from "@/components/ui/esqueleto";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { notificar } from "@/components/ui/toast";

type Visao = "estoque" | "reservas";

const TODOS = "";

const TOM_MOVIMENTACAO: Record<TipoMovimentacao, SeloProps["tom"]> = {
  [TipoMovimentacao.ENTRADA]: "positivo",
  [TipoMovimentacao.SAIDA]: "vinho",
  [TipoMovimentacao.AJUSTE]: "ouro",
  [TipoMovimentacao.CADASTRO]: "neutro",
  [TipoMovimentacao.EXCLUSAO]: "negativo",
};

const TOM_RESERVA: Record<StatusLogReserva, SeloProps["tom"]> = {
  [StatusLogReserva.ATIVA]: "vinho",
  [StatusLogReserva.CONCLUIDA]: "positivo",
  [StatusLogReserva.CANCELADA]: "neutro",
};

/** Membros que aparecem nos registros, em ordem alfabética, para o filtro. */
function membrosDe(registros: { usuarioId: string; usuarioNome: string }[]) {
  const nomes = new Map<string, string>();
  for (const r of registros) if (!nomes.has(r.usuarioId)) nomes.set(r.usuarioId, r.usuarioNome);
  return [...nomes]
    .map(([usuarioId, nome]) => ({ usuarioId, nome: nome || usuarioId }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

/**
 * CAMADA DE APRESENTAÇÃO — relatório do Coordenador: o histórico do estoque
 * (entradas, saídas, ajustes, cadastros e exclusões) e o das reservas e usos
 * de equipamentos, por período e por membro. O período consulta o banco; o
 * filtro por membro é aplicado em memória sobre o que chegou.
 */
export function RelatorioLogs() {
  const t = useTranslations("relatorio");
  const formatar = useFormatter();
  const formatarQuantidade = useFormatarQuantidade();
  const hoje = dataNoLaboratorio(new Date());
  const [visao, setVisao] = useState<Visao>("estoque");
  const [inicio, setInicio] = useState(() => somarDias(hoje, -(DIAS_PADRAO_RELATORIO - 1)));
  const [fim, setFim] = useState(hoje);
  const [membro, setMembro] = useState(TODOS);

  // Período inválido não chega a consultar o banco: mostra o aviso e espera.
  const valido = relatorioService.periodoValido(inicio, fim);
  const estoque = useTempoReal<MovimentacaoEstoque[]>(
    (aoReceber, aoFalhar) => {
      if (!valido || visao !== "estoque") {
        aoReceber([]);
        return () => {};
      }
      return relatorioService.escutarEstoque(inicio, fim, aoReceber, aoFalhar);
    },
    [inicio, fim, valido, visao],
  );
  const reservas = useTempoReal<LogReserva[]>(
    (aoReceber, aoFalhar) => {
      if (!valido || visao !== "reservas") {
        aoReceber([]);
        return () => {};
      }
      return relatorioService.escutarReservas(inicio, fim, aoReceber, aoFalhar);
    },
    [inicio, fim, valido, visao],
  );

  const atual = visao === "estoque" ? estoque : reservas;
  const doPeriodo = useMemo(() => atual.dados ?? [], [atual.dados]);
  const membros = useMemo(() => membrosDe(doPeriodo), [doPeriodo]);
  const filtrar = <T extends { usuarioId: string }>(lista: T[]) =>
    membro === TODOS ? lista : lista.filter((r) => r.usuarioId === membro);
  const movimentacoes = filtrar(estoque.dados ?? []);
  const eventos = filtrar(reservas.dados ?? []);
  const quantos = visao === "estoque" ? movimentacoes.length : eventos.length;
  const pronto = valido && !atual.carregando && !atual.erro;

  const quando = (instante: Date | undefined) =>
    instante && !Number.isNaN(instante.getTime())
      ? formatar.dateTime(instante, {
          day: "2-digit",
          month: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          timeZone: FUSO_LABORATORIO,
        })
      : "—";
  const hora = (instante: Date) =>
    formatar.dateTime(instante, { hour: "2-digit", minute: "2-digit", timeZone: FUSO_LABORATORIO });

  function trocarVisao(nova: Visao) {
    setVisao(nova);
    setMembro(TODOS);
  }

  function exportar() {
    if (quantos === 0) {
      notificar(t("exportarVazio"), "erro");
      return;
    }
    const linhas: CelulaCsv[][] =
      visao === "estoque"
        ? movimentacoes.map((m) => [
            quando(m.dataHora),
            m.produtoNome,
            t(`tipo.${m.tipo}`),
            m.quantidadeAnterior,
            m.quantidadeNova,
            variacao(m),
            m.unidade,
            m.usuarioNome,
          ])
        : eventos.map((e) => [
            quando(e.dataHoraReserva),
            e.equipamentoNome,
            t(`status.${e.status}`),
            e.observacao,
            quando(e.dataHoraInicio),
            quando(e.dataHoraFim),
            e.usuarioNome,
            e.usuarioEmail,
            e.motivoCancelamento,
          ]);
    const csv = gerarCsv(t.raw(`csv.${visao}`) as string[], linhas);
    baixarCsv(`${t(`csv.arquivo.${visao}`)}_${inicio}_${fim}.csv`, csv);
    notificar(t("exportado"));
  }

  return (
    <div className="flex flex-col gap-5">
      <Abas<Visao>
        rotulo={t("abas.rotulo")}
        ativa={visao}
        aoTrocar={trocarVisao}
        abas={[
          { chave: "estoque", rotulo: t("abas.estoque") },
          { chave: "reservas", rotulo: t("abas.reservas") },
        ]}
        className="w-full sm:w-auto sm:max-w-[420px]"
      />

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

      <div role="tabpanel" aria-labelledby={idAba(visao)} className="flex flex-col gap-3">
        {!valido && <Alerta>{t("periodoInvalido", { maximo: MAXIMO_DIAS_RELATORIO })}</Alerta>}
        {atual.erro && <Alerta>{t("erroCarregar")}</Alerta>}
        {valido && atual.carregando && <Esqueleto className="h-48" />}

        {pronto && quantos === 0 && (
          <EstadoVazio icone={FileClock} titulo={t(`vazio.${visao}`)} />
        )}

        {pronto && visao === "estoque" && movimentacoes.length > 0 && (
          <>
            <p className="text-[12.5px] font-semibold text-tinta-suave">{t("avisoAndroid")}</p>
            <ul className="flex flex-col gap-2">
              {movimentacoes.map((m) => {
                const delta = variacao(m);
                return (
                  <Cartao
                    key={m.id}
                    como="li"
                    tom="branco"
                    className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5"
                  >
                    <Selo tom={TOM_MOVIMENTACAO[m.tipo]} className="w-[84px] justify-center">
                      {t(`tipo.${m.tipo}`)}
                    </Selo>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14.5px] font-extrabold text-tinta">{m.produtoNome}</p>
                      <p className="text-[12.5px] font-semibold text-tinta-suave">
                        {m.usuarioNome} · {quando(m.dataHora)}
                      </p>
                    </div>
                    <p className="text-[13.5px] font-bold text-tinta-media">
                      {m.quantidadeAnterior !== null && m.quantidadeNova !== null
                        ? t("deAte", {
                            antes: formatarQuantidade(m.quantidadeAnterior, ""),
                            depois: formatarQuantidade(m.quantidadeNova, m.unidade),
                          })
                        : formatarQuantidade(m.quantidadeNova ?? m.quantidadeAnterior ?? 0, m.unidade)}
                      {delta !== null && delta !== 0 && (
                        <span className={delta > 0 ? "ml-2 text-positivo" : "ml-2 text-vinho"}>
                          {delta > 0 ? "+" : "−"}
                          {formatarQuantidade(Math.abs(delta), "")}
                        </span>
                      )}
                    </p>
                  </Cartao>
                );
              })}
            </ul>
          </>
        )}

        {pronto && visao === "reservas" && eventos.length > 0 && (
          <ul className="flex flex-col gap-2">
            {eventos.map((e) => (
              <Cartao
                key={e.id}
                como="li"
                tom="branco"
                className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5"
              >
                <Selo tom={TOM_RESERVA[e.status]} className="w-[84px] justify-center">
                  {t(`status.${e.status}`)}
                </Selo>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14.5px] font-extrabold text-tinta">
                    {e.equipamentoNome}
                    {e.observacao && (
                      <span className="font-semibold text-tinta-suave"> · {e.observacao}</span>
                    )}
                  </p>
                  <p className="text-[12.5px] font-semibold text-tinta-suave">
                    {e.usuarioNome || e.usuarioEmail} · {quando(e.dataHoraReserva)}
                    {e.motivoCancelamento && ` · ${t("motivo", { motivo: e.motivoCancelamento })}`}
                  </p>
                </div>
                {!Number.isNaN(e.dataHoraInicio.getTime()) && (
                  <p className="text-[13px] font-bold text-tinta-media">
                    {t("periodoReservado", {
                      inicio: quando(e.dataHoraInicio),
                      fim:
                        dataNoLaboratorio(e.dataHoraInicio) === dataNoLaboratorio(e.dataHoraFim)
                          ? hora(e.dataHoraFim)
                          : quando(e.dataHoraFim),
                    })}
                  </p>
                )}
              </Cartao>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
