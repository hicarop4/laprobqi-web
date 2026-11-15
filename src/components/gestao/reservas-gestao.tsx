"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { CalendarPlus, Pencil, Search, X } from "lucide-react";

import { ReservaIniciadaError, reservaService } from "@/services/reserva.service";
import { equipamentoService } from "@/services/equipamento.service";
import { usuarioService } from "@/services/usuario.service";
import { useTempoReal } from "@/hooks/use-tempo-real";
import { useFormatarPeriodo } from "@/hooks/use-formatar-periodo";
import { useAgora } from "@/hooks/use-agora";
import { useAuthStore } from "@/stores/auth.store";
import { normalizarTexto } from "@/models/importacao";
import { agruparReservas, situacaoNoMomento, type Reserva } from "@/models/reserva";
import { DialogoReserva, type AlvoReserva } from "@/components/equipamentos/dialogo-reserva";
import { CLASSE_CELULA } from "@/components/gestao/tabela-estoque";
import { DialogoConfirmacao } from "@/components/ui/dialogo-confirmacao";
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
 * CAMADA DE APRESENTAÇÃO — reservas de todos, na Gestão do Coordenador
 * (RF-07, RF-08): filtros por equipamento e por membro, alteração de horário
 * e cancelamento sem o prazo de 2 h, e reserva nova em nome de um membro. O
 * conflito de horário continua conferido no banco, como em qualquer reserva.
 */
export function ReservasGestao() {
  const t = useTranslations("gestao.reservas");
  const formatarPeriodo = useFormatarPeriodo();
  const usuario = useAuthStore((s) => s.usuario);
  const agora = useAgora();
  const { dados: reservas, carregando, erro } = useTempoReal(reservaService.escutarAtivas, []);
  const { dados: equipamentos } = useTempoReal(equipamentoService.escutar, []);
  const { dados: membros } = useTempoReal(usuarioService.escutar, []);
  const [equipamentoId, setEquipamentoId] = useState(TODOS);
  const [busca, setBusca] = useState("");
  const [novaPara, setNovaPara] = useState(TODOS);
  const [novaEquipamento, setNovaEquipamento] = useState(TODOS);
  const [alvo, setAlvo] = useState<AlvoReserva | null>(null);
  const [cancelando, setCancelando] = useState<Reserva | null>(null);

  const filtradas = useMemo(() => {
    const termo = normalizarTexto(busca);
    return agruparReservas(reservas ?? [])
      .filter((r) => equipamentoId === TODOS || r.equipamentoId === equipamentoId)
      .filter((r) => !termo || normalizarTexto(r.usuarioNome).includes(termo))
      .sort((a, b) => a.horaInicio.getTime() - b.horaInicio.getTime());
  }, [reservas, equipamentoId, busca]);

  function abrirNova() {
    const membro = membros?.find((m) => m.id === novaPara);
    const equipamento = equipamentos?.find((e) => e.id === novaEquipamento);
    if (!membro || !equipamento) return;
    setAlvo({ modo: "nova", equipamento, para: { id: membro.id, nome: membro.nome } });
  }

  async function cancelar(): Promise<string | void> {
    if (!cancelando || !usuario) return;
    try {
      await reservaService.cancelar(usuario, cancelando);
      notificar(t("cancelada"));
    } catch (e) {
      return e instanceof ReservaIniciadaError ? t("iniciadaDica") : t("erroCancelar");
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <Cartao className="flex flex-wrap items-end gap-3 p-4">
        <p className="w-full text-xs font-extrabold uppercase tracking-[0.08em] text-tinta-fraca">
          {t("nova")}
        </p>
        <div className="flex min-w-[200px] flex-1 flex-col">
          <label
            htmlFor="gestao-nova-membro"
            className="mb-1.5 text-[12.5px] font-bold text-tinta-media"
          >
            {t("membro")}
          </label>
          <select
            id="gestao-nova-membro"
            value={novaPara}
            onChange={(e) => setNovaPara(e.target.value)}
            className={`${CLASSE_CELULA} h-[46px]`}
          >
            <option value={TODOS} disabled>
              {t("escolherMembro")}
            </option>
            {(membros ?? []).map((m) => (
              <option key={m.id} value={m.id}>
                {m.nome || m.email}
              </option>
            ))}
          </select>
        </div>
        <div className="flex min-w-[200px] flex-1 flex-col">
          <label
            htmlFor="gestao-nova-equipamento"
            className="mb-1.5 text-[12.5px] font-bold text-tinta-media"
          >
            {t("equipamento")}
          </label>
          <select
            id="gestao-nova-equipamento"
            value={novaEquipamento}
            onChange={(e) => setNovaEquipamento(e.target.value)}
            className={`${CLASSE_CELULA} h-[46px]`}
          >
            <option value={TODOS} disabled>
              {t("escolherEquipamento")}
            </option>
            {(equipamentos ?? []).map((e) => (
              <option key={e.id} value={e.id} disabled={e.emManutencao}>
                {e.nome}
                {e.emManutencao ? ` (${t("emManutencao")})` : ""}
              </option>
            ))}
          </select>
        </div>
        <Botao
          variante="primario"
          onClick={abrirNova}
          disabled={novaPara === TODOS || novaEquipamento === TODOS}
        >
          <CalendarPlus aria-hidden className="h-[18px] w-[18px]" />
          {t("escolherHorario")}
        </Botao>
      </Cartao>

      <div className="flex flex-wrap items-end gap-3">
        <Campo
          type="search"
          rotulo={t("buscarMembro")}
          rotuloOculto
          icone={Search}
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder={t("buscarMembro")}
          className="w-full max-w-xs"
          classeContainer="h-[46px]"
        />
        <select
          aria-label={t("filtroEquipamento")}
          value={equipamentoId}
          onChange={(e) => setEquipamentoId(e.target.value)}
          className={`${CLASSE_CELULA} h-[46px] w-auto min-w-[220px]`}
        >
          <option value={TODOS}>{t("todosEquipamentos")}</option>
          {(equipamentos ?? []).map((e) => (
            <option key={e.id} value={e.id}>
              {e.nome}
            </option>
          ))}
        </select>
      </div>

      {erro && <Alerta>{t("erroCarregar")}</Alerta>}
      {carregando && <Esqueleto className="h-48" />}
      {!carregando && !erro && filtradas.length === 0 && <EstadoVazio titulo={t("vazio")} />}

      {!carregando && !erro && filtradas.length > 0 && (
        <ul className="flex flex-col gap-2">
          {filtradas.map((r) => {
            const situacao = situacaoNoMomento(r, agora);
            return (
              <Cartao
                key={r.id}
                como="li"
                tom="branco"
                className="flex flex-wrap items-center gap-3 py-3.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14.5px] font-extrabold text-tinta">
                    {r.equipamentoNome}
                  </p>
                  <p className="text-[12.5px] font-semibold text-tinta-suave">
                    {formatarPeriodo(r.horaInicio, r.horaFim)} · {r.usuarioNome || "—"}
                  </p>
                </div>
                {situacao !== "futura" ? (
                  <Selo
                    tom={situacao === "em-andamento" ? "ouro" : "neutro"}
                    title={t("iniciadaDica")}
                  >
                    {t(situacao === "em-andamento" ? "emAndamento" : "encerrada")}
                  </Selo>
                ) : (
                  <div className="flex gap-2">
                    <Botao
                      variante="contorno"
                      tamanho="sm"
                      onClick={() => setAlvo({ modo: "alterar", reserva: r })}
                    >
                      <Pencil aria-hidden className="h-4 w-4" />
                      {t("alterar")}
                    </Botao>
                    <Botao
                      variante="fantasma"
                      tamanho="sm"
                      onClick={() => setCancelando(r)}
                      className="hover:bg-negativo/10 hover:text-negativo"
                    >
                      <X aria-hidden className="h-4 w-4" />
                      {t("cancelar")}
                    </Botao>
                  </div>
                )}
              </Cartao>
            );
          })}
        </ul>
      )}

      <DialogoReserva alvo={alvo} aoFechar={() => setAlvo(null)} reservasAtivas={reservas ?? []} />
      <DialogoConfirmacao
        aberto={cancelando !== null}
        aoFechar={() => setCancelando(null)}
        titulo={t("cancelarTitulo")}
        descricao={
          cancelando
            ? t("cancelarTexto", {
                equipamento: cancelando.equipamentoNome,
                nome: cancelando.usuarioNome || "—",
                quando: formatarPeriodo(cancelando.horaInicio, cancelando.horaFim),
              })
            : undefined
        }
        rotuloConfirmar={t("cancelarConfirmar")}
        rotuloCancelar={t("manter")}
        perigo
        aoConfirmar={cancelar}
      />
    </div>
  );
}
