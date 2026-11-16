"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  ArrowLeft,
  CalendarClock,
  CalendarPlus,
  ExternalLink,
  Pencil,
  Trash2,
  Wrench,
} from "lucide-react";

import { equipamentoService } from "@/services/equipamento.service";
import { reservaService } from "@/services/reserva.service";
import { useTempoReal } from "@/hooks/use-tempo-real";
import { useFormatarPeriodo } from "@/hooks/use-formatar-periodo";
import { useAgora } from "@/hooks/use-agora";
import { useAuthStore } from "@/stores/auth.store";
import { isCoordenador } from "@/models/usuario";
import { statusExibido, type Equipamento } from "@/models/equipamento";
import { StatusReserva, agruparReservas } from "@/models/reserva";
import { urlExternaSegura } from "@/lib/url-segura";
import { TOM_STATUS } from "@/components/equipamentos/lista-equipamentos";
import { DialogoReserva, type AlvoReserva } from "@/components/equipamentos/dialogo-reserva";
import { FormularioEquipamento } from "@/components/equipamentos/formulario-equipamento";
import { Botao } from "@/components/ui/botao";
import { Cartao, TituloCartao } from "@/components/ui/cartao";
import { Selo } from "@/components/ui/selo";
import { Alerta } from "@/components/ui/alerta";
import { Esqueleto } from "@/components/ui/esqueleto";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { DialogoConfirmacao } from "@/components/ui/dialogo-confirmacao";
import { notificar } from "@/components/ui/toast";

/**
 * Detalhe do equipamento: status, POP, agenda de reservas e, para o
 * Coordenador, edição, manutenção e exclusão (RF-06, RF-10; caso de uso
 * Gerenciar equipamentos). Tudo em tempo real (RNF-05).
 */
export function DetalheEquipamento({ id }: { id: string }) {
  const t = useTranslations("equipamentos");
  const router = useRouter();
  const formatarPeriodo = useFormatarPeriodo();
  const usuario = useAuthStore((s) => s.usuario);
  const coordenador = isCoordenador(usuario);
  const [alvo, setAlvo] = useState<AlvoReserva | null>(null);
  const [editando, setEditando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const [alternando, setAlternando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const { dados: equipamento, carregando, erro: erroCarregar } = useTempoReal<Equipamento | null>(
    (aoReceber, aoFalhar) => equipamentoService.escutarUm(id, aoReceber, aoFalhar),
    [id],
  );
  const { dados: ativas } = useTempoReal(reservaService.escutarAtivas, []);

  const agora = useAgora();
  const reservas = useMemo(() => ativas ?? [], [ativas]);
  // A agenda mostra cada reserva inteira, mesmo as de vários dias.
  const agenda = useMemo(
    () =>
      agruparReservas(reservas).filter(
        (r) =>
          r.equipamentoId === id &&
          r.status === StatusReserva.ATIVA &&
          r.horaFim.getTime() > agora.getTime(),
      ),
    [reservas, id, agora],
  );

  async function alternarManutencao(equip: Equipamento) {
    setErro(null);
    setAlternando(true);
    try {
      await equipamentoService.alternarManutencao(id, !equip.emManutencao);
      notificar(equip.emManutencao ? t("detalhe.manutencaoDesativada") : t("detalhe.manutencaoAtivada"));
    } catch {
      setErro(t("detalhe.erroAcao"));
    } finally {
      setAlternando(false);
    }
  }

  async function excluir(): Promise<string | void> {
    try {
      // A janela já avisou das reservas pendentes; confirmar cancela todas.
      await equipamentoService.excluir(id, true);
      notificar(t("detalhe.excluido"));
      router.push("/equipamentos");
    } catch {
      return t("detalhe.erroAcao");
    }
  }

  // Sem as reservas, o status sairia "Disponível" e mudaria em seguida.
  if (carregando || ativas === undefined) return <Esqueleto className="h-80 max-w-[860px]" />;
  if (erroCarregar) return <Alerta>{t("erroCarregar")}</Alerta>;

  const voltar = (
    <Link
      href="/equipamentos"
      className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-extrabold text-tinta-media hover:text-vinho"
    >
      <ArrowLeft aria-hidden className="h-4 w-4" />
      {t("detalhe.voltar")}
    </Link>
  );

  if (!equipamento) {
    return (
      <div className="max-w-[860px]">
        {voltar}
        <EstadoVazio icone={Wrench} titulo={t("detalhe.naoEncontrado")} />
      </div>
    );
  }

  const status = statusExibido(equipamento, reservas, agora);
  const pop = urlExternaSegura(equipamento.linkPop);

  return (
    <div className="flex max-w-[860px] flex-col gap-5">
      <div>{voltar}</div>

      <Cartao como="section" tom="branco" className="flex flex-col gap-4 p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-[22px] font-extrabold text-tinta">{equipamento.nome}</h1>
          <Selo tom={TOM_STATUS[status]}>
            {status === "MANUTENCAO" && <Wrench aria-hidden className="h-3 w-3" />}
            {t(`status.${status}`)}
          </Selo>
        </div>
        {equipamento.descricao && (
          <p className="text-[14px] font-medium leading-relaxed text-tinta-media">
            {equipamento.descricao}
          </p>
        )}
        {equipamento.emManutencao && (
          <p className="rounded-campo border border-ouro-borda bg-ouro-tint px-3.5 py-2.5 text-[13px] font-semibold text-ouro-texto">
            {t("detalhe.emManutencaoAviso")}
          </p>
        )}
        {pop && (
          <a
            href={pop}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-fit items-center gap-1.5 text-[13px] font-extrabold text-vinho hover:underline"
          >
            <ExternalLink aria-hidden className="h-4 w-4" />
            {t("verPop")}
          </a>
        )}

        <div className="flex flex-wrap gap-3 pt-1">
          <Botao
            variante="primario"
            onClick={() => setAlvo({ modo: "nova", equipamento })}
            disabled={equipamento.emManutencao}
          >
            <CalendarPlus aria-hidden className="h-[18px] w-[18px]" />
            {t("reservar")}
          </Botao>
          {coordenador && (
            <>
              <Botao variante="contorno" onClick={() => setEditando(true)}>
                <Pencil aria-hidden className="h-[18px] w-[18px]" />
                {t("detalhe.editar")}
              </Botao>
              <Botao
                variante="contorno"
                onClick={() => alternarManutencao(equipamento)}
                carregando={alternando}
              >
                {!alternando && <Wrench aria-hidden className="h-[18px] w-[18px]" />}
                {equipamento.emManutencao
                  ? t("detalhe.manutencaoDesativar")
                  : t("detalhe.manutencaoAtivar")}
              </Botao>
              <Botao variante="fantasma" onClick={() => setExcluindo(true)}>
                <Trash2 aria-hidden className="h-[18px] w-[18px]" />
                {t("detalhe.excluir")}
              </Botao>
            </>
          )}
        </div>
        {erro && <Alerta>{erro}</Alerta>}
      </Cartao>

      <Cartao como="section">
        <TituloCartao>{t("detalhe.agenda")}</TituloCartao>
        {agenda.length === 0 ? (
          <p className="text-[13px] font-semibold text-tinta-suave">{t("detalhe.agendaVazia")}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {agenda.map((r) => (
              <li
                key={r.id}
                className="flex flex-wrap items-center gap-3 rounded-[12px] bg-white px-4 py-2.5"
              >
                <CalendarClock aria-hidden className="h-[18px] w-[18px] shrink-0 text-ouro-texto" />
                <span className="flex-1 text-[13.5px] font-semibold text-tinta">
                  {formatarPeriodo(r.horaInicio, r.horaFim)}
                </span>
                <span className="text-[13px] font-bold text-tinta-suave">{r.usuarioNome}</span>
              </li>
            ))}
          </ul>
        )}
      </Cartao>

      <DialogoReserva alvo={alvo} aoFechar={() => setAlvo(null)} reservasAtivas={reservas} />
      {coordenador && (
        <>
          <FormularioEquipamento
            aberto={editando}
            aoFechar={() => setEditando(false)}
            equipamento={equipamento}
          />
          <DialogoConfirmacao
            aberto={excluindo}
            aoFechar={() => setExcluindo(false)}
            titulo={t("detalhe.excluirTitulo", { nome: equipamento.nome })}
            descricao={t("detalhe.excluirTexto")}
            rotuloConfirmar={t("detalhe.excluirConfirmar")}
            rotuloCancelar={t("detalhe.manter")}
            perigo
            aoConfirmar={excluir}
          >
            {agenda.length > 0 && <Alerta>{t("detalhe.excluirComReservas", { n: agenda.length })}</Alerta>}
          </DialogoConfirmacao>
        </>
      )}
    </div>
  );
}
