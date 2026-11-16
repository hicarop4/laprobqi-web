"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { CalendarPlus, ChevronRight, ExternalLink, FilePlus2, Search, Wrench, X } from "lucide-react";

import { equipamentoService } from "@/services/equipamento.service";
import { useTempoReal } from "@/hooks/use-tempo-real";
import { useFormatarPeriodo } from "@/hooks/use-formatar-periodo";
import { useAgora } from "@/hooks/use-agora";
import { useAuthStore } from "@/stores/auth.store";
import { isCoordenador } from "@/models/usuario";
import { DialogoPop } from "@/components/equipamentos/dialogo-pop";
import {
  disponivelNoPeriodo,
  filtrarPorNome,
  proximaReserva,
  statusExibido,
  type Equipamento,
  type StatusExibido,
} from "@/models/equipamento";
import { deCampoDataHora } from "@/models/fuso-laboratorio";
import { agruparReservas, type Periodo, type Reserva } from "@/models/reserva";
import { urlExternaSegura } from "@/lib/url-segura";
import { Botao } from "@/components/ui/botao";
import { Campo } from "@/components/ui/campo";
import { Cartao } from "@/components/ui/cartao";
import { Selo, type SeloProps } from "@/components/ui/selo";
import { Alerta } from "@/components/ui/alerta";
import { Esqueleto } from "@/components/ui/esqueleto";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { cn } from "@/lib/utils";

const FILTROS: (StatusExibido | "TODOS")[] = ["TODOS", "DISPONIVEL", "RESERVADO", "EM_USO", "MANUTENCAO"];

export const TOM_STATUS: Record<StatusExibido, SeloProps["tom"]> = {
  DISPONIVEL: "positivo",
  RESERVADO: "ouro",
  EM_USO: "vinho",
  MANUTENCAO: "neutro",
};

/**
 * CAMADA DE APRESENTAÇÃO — lista de equipamentos (RF-06): busca por nome,
 * filtro por status e busca avançada por período livre. A lista e as reservas
 * são assinaturas em tempo real (RNF-05); filtros e status são calculados em
 * memória sobre o que já chegou.
 */
export function ListaEquipamentos({
  reservas: reservasRecebidas,
  aoReservar,
  filtroInicial = "TODOS",
}: {
  /** Filtro de status já aplicado ao abrir (link do painel inicial). */
  filtroInicial?: StatusExibido | "TODOS";
  /**
   * Reservas ativas de todos, escutadas pelo painel; `undefined` enquanto
   * chegam. Sem elas o status sairia "Disponível" para tudo e mudaria depois.
   */
  reservas: Reserva[] | undefined;
  aoReservar: (equipamento: Equipamento, periodo?: Periodo) => void;
}) {
  const t = useTranslations("equipamentos");
  const formatar = useFormatter();
  const formatarPeriodo = useFormatarPeriodo();
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<StatusExibido | "TODOS">(filtroInicial);
  const [inicioBusca, setInicioBusca] = useState("");
  const [fimBusca, setFimBusca] = useState("");
  const { dados, carregando: carregandoEquipamentos, erro } = useTempoReal(equipamentoService.escutar, []);
  const carregando = carregandoEquipamentos || reservasRecebidas === undefined;
  const reservas = useMemo(() => reservasRecebidas ?? [], [reservasRecebidas]);
  const coordenador = isCoordenador(useAuthStore((s) => s.usuario));
  // Equipamento cujo POP o Coordenador está cadastrando pelo atalho do cartão.
  const [popPara, setPopPara] = useState<Equipamento | null>(null);

  const agora = useAgora();
  const periodoBusca = useMemo((): Periodo | null => {
    const inicio = deCampoDataHora(inicioBusca);
    const fim = deCampoDataHora(fimBusca);
    return inicio && fim && fim > inicio ? { inicio, fim } : null;
  }, [inicioBusca, fimBusca]);
  const periodoIncompleto = Boolean(inicioBusca || fimBusca) && !periodoBusca;
  // Status e disponibilidade são conferidos dia a dia; o que se exibe
  // ("próxima reserva", "em uso até") é a reserva inteira.
  const agrupadas = useMemo(() => agruparReservas(reservas), [reservas]);

  const equipamentos = useMemo(() => {
    let lista = filtrarPorNome(dados ?? [], busca);
    if (periodoBusca) lista = lista.filter((e) => disponivelNoPeriodo(e, reservas, periodoBusca));
    if (filtro !== "TODOS") lista = lista.filter((e) => statusExibido(e, reservas, agora) === filtro);
    return lista;
  }, [dados, busca, filtro, periodoBusca, reservas, agora]);

  function limparPeriodo() {
    setInicioBusca("");
    setFimBusca("");
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-4">
        <Campo
          type="search"
          rotulo={t("buscarRotulo")}
          rotuloOculto
          icone={Search}
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder={t("buscar")}
          className="w-full max-w-sm"
          classeContainer="h-[46px]"
        />

        <div role="group" aria-label={t("filtros.rotulo")} className="flex flex-wrap gap-2">
          {FILTROS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filtro === f}
              onClick={() => setFiltro(f)}
              className={cn(
                "rounded-full border-[1.5px] px-3.5 py-1.5 text-[12.5px] font-bold",
                filtro === f
                  ? "border-vinho bg-vinho text-white"
                  : "border-contorno-forte bg-white text-tinta-media hover:border-vinho/40",
              )}
            >
              {f === "TODOS" ? t("filtros.todos") : t(`status.${f}`)}
            </button>
          ))}
        </div>

        <Cartao className="flex flex-wrap items-end gap-3 p-4">
          <p className="w-full text-xs font-extrabold uppercase tracking-[0.08em] text-tinta-fraca">
            {t("periodo.titulo")}
          </p>
          <Campo
            type="datetime-local"
            rotulo={t("periodo.de")}
            value={inicioBusca}
            onChange={(e) => setInicioBusca(e.target.value)}
            classeContainer="h-[46px] bg-white"
          />
          <Campo
            type="datetime-local"
            rotulo={t("periodo.ate")}
            value={fimBusca}
            min={inicioBusca || undefined}
            onChange={(e) => setFimBusca(e.target.value)}
            classeContainer="h-[46px] bg-white"
          />
          {(inicioBusca || fimBusca) && (
            <Botao variante="fantasma" tamanho="sm" onClick={limparPeriodo} className="mb-1.5">
              <X aria-hidden className="h-4 w-4" />
              {t("periodo.limpar")}
            </Botao>
          )}
          {periodoBusca && !carregando && (
            <p aria-live="polite" className="w-full text-[13px] font-bold text-positivo">
              {t("periodo.livres", { n: equipamentos.length })}
            </p>
          )}
          {periodoIncompleto && inicioBusca && fimBusca && (
            <p className="w-full text-[13px] font-bold text-negativo">{t("periodo.invalido")}</p>
          )}
        </Cartao>
      </div>

      {carregando && (
        <ul aria-hidden className="grid gap-4 sm:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <li key={i}>
              <Esqueleto className="h-[150px]" />
            </li>
          ))}
        </ul>
      )}

      {erro && <Alerta>{t("erroCarregar")}</Alerta>}

      {!carregando && !erro && equipamentos.length === 0 && (
        <EstadoVazio
          titulo={
            busca
              ? t("vazioBusca", { termo: busca })
              : filtro !== "TODOS" || periodoBusca
                ? t("vazioFiltro")
                : t("vazio")
          }
        />
      )}

      {!carregando && !erro && equipamentos.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2">
          {equipamentos.map((eq) => {
            const status = statusExibido(eq, reservas, agora);
            const proxima = proximaReserva(eq, agrupadas, agora);
            const pop = urlExternaSegura(eq.linkPop);
            const emUsoAgora =
              proxima && proxima.horaInicio.getTime() <= agora.getTime() ? proxima : undefined;
            return (
              <Cartao key={eq.id} como="li" tom="branco" className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-[15px] font-extrabold leading-snug text-tinta">{eq.nome}</h3>
                  <Selo tom={TOM_STATUS[status]}>
                    {status === "MANUTENCAO" && <Wrench aria-hidden className="h-3 w-3" />}
                    {t(`status.${status}`)}
                  </Selo>
                </div>

                {eq.descricao && (
                  <p className="text-[12.5px] font-semibold leading-relaxed text-tinta-suave">
                    {eq.descricao}
                  </p>
                )}

                {emUsoAgora ? (
                  <p className="text-[12.5px] font-bold text-vinho">
                    {t("emUsoAte", {
                      quando: formatar.dateTime(emUsoAgora.horaFim, {
                        day: "2-digit",
                        month: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      }),
                    })}
                  </p>
                ) : (
                  proxima && (
                    <p className="text-[12.5px] font-bold text-ouro-texto">
                      {t("proxima", { quando: formatarPeriodo(proxima.horaInicio, proxima.horaFim) })}
                    </p>
                  )
                )}

                {/* RF-10 — link do POP específico do equipamento. Sem POP, o
                    Coordenador cadastra ali mesmo; os demais não veem nada. */}
                {pop ? (
                  <a
                    href={pop}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-fit items-center gap-1.5 text-[12.5px] font-extrabold text-vinho hover:underline"
                  >
                    <ExternalLink aria-hidden className="h-[14px] w-[14px]" />
                    {t("verPop")}
                  </a>
                ) : (
                  coordenador && (
                    <button
                      type="button"
                      onClick={() => setPopPara(eq)}
                      className="inline-flex w-fit items-center gap-1.5 text-[12.5px] font-extrabold text-ouro-texto hover:underline"
                    >
                      <FilePlus2 aria-hidden className="h-[14px] w-[14px]" />
                      {t("adicionarPop")}
                    </button>
                  )
                )}

                <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
                  <Botao
                    variante="primario"
                    tamanho="sm"
                    onClick={() => aoReservar(eq, periodoBusca ?? undefined)}
                    disabled={eq.emManutencao}
                  >
                    <CalendarPlus aria-hidden className="h-4 w-4" />
                    {t("reservar")}
                  </Botao>
                  <Link
                    href={`/equipamentos/${eq.id}`}
                    className="inline-flex h-9 items-center gap-1 rounded-[10px] px-3 text-[12.5px] font-extrabold text-tinta-media hover:bg-areia-superficie"
                  >
                    {t("detalhes")}
                    <ChevronRight aria-hidden className="h-4 w-4" />
                  </Link>
                </div>
              </Cartao>
            );
          })}
        </ul>
      )}

      {coordenador && <DialogoPop equipamento={popPara} aoFechar={() => setPopPara(null)} />}
    </div>
  );
}
