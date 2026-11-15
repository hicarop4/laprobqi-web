"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { CalendarClock } from "lucide-react";

import {
  ConflitoReservaError,
  EquipamentoEmManutencaoError,
  ForaDoPrazoError,
  PeriodoReservaInvalidoError,
  ReservaDeOutroUsuarioError,
  ReservaIniciadaError,
  reservaService,
} from "@/services/reserva.service";
import { useAuthStore } from "@/stores/auth.store";
import { useFormatarPeriodo } from "@/hooks/use-formatar-periodo";
import { deCampoDataHora, paraCampoDataHora } from "@/models/fuso-laboratorio";
import {
  MAXIMO_DIAS_RESERVA,
  StatusReserva,
  agruparReservas,
  type Periodo,
  type Reserva,
} from "@/models/reserva";
import type { Equipamento } from "@/models/equipamento";
import type { Usuario } from "@/models/usuario";
import { Dialogo } from "@/components/ui/dialogo";
import { Botao } from "@/components/ui/botao";
import { Campo } from "@/components/ui/campo";
import { Alerta } from "@/components/ui/alerta";
import { notificar } from "@/components/ui/toast";

export type AlvoReserva =
  | {
      modo: "nova";
      equipamento: Equipamento;
      periodo?: Periodo;
      /** Membro dono da reserva, quando o Coordenador reserva em nome de alguém. */
      para?: Pick<Usuario, "id" | "nome">;
    }
  | { modo: "alterar"; reserva: Reserva };

const HORA_MS = 60 * 60 * 1000;
const MAXIMO_OCUPADOS_EXIBIDOS = 5;

/** Sugestão para reserva nova: a próxima hora cheia, por uma hora. */
function periodoSugerido(agora: Date = new Date()): Periodo {
  const inicio = new Date(Math.ceil(agora.getTime() / HORA_MS) * HORA_MS);
  return { inicio, fim: new Date(inicio.getTime() + HORA_MS) };
}

/**
 * Reservar um equipamento ou alterar o horário de uma reserva própria
 * (RF-07, RF-08; caso de uso Reservar equipamento). Mostra os horários já
 * reservados do equipamento para a pessoa escolher um livre; o conflito é
 * conferido de novo no banco ao confirmar.
 */
export function DialogoReserva({
  alvo,
  aoFechar,
  reservasAtivas,
}: {
  /** `null` mantém a janela fechada. */
  alvo: AlvoReserva | null;
  aoFechar: () => void;
  /** Reservas ativas de todos, já escutadas pela tela que abriu a janela. */
  reservasAtivas: Reserva[];
}) {
  const t = useTranslations("reservas");
  const formatarPeriodo = useFormatarPeriodo();
  const usuario = useAuthStore((s) => s.usuario);
  const [inicio, setInicio] = useState("");
  const [fim, setFim] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const equipamentoId = alvo?.modo === "nova" ? alvo.equipamento.id : alvo?.reserva.equipamentoId;
  const equipamentoNome =
    alvo?.modo === "nova" ? alvo.equipamento.nome : alvo?.reserva.equipamentoNome;
  const proprioId = alvo?.modo === "alterar" ? alvo.reserva.id : undefined;

  // Cada abertura começa do período da reserva, do período buscado ou da sugestão.
  useEffect(() => {
    if (!alvo) return;
    const periodo =
      alvo.modo === "alterar"
        ? { inicio: alvo.reserva.horaInicio, fim: alvo.reserva.horaFim }
        : (alvo.periodo ?? periodoSugerido());
    setInicio(paraCampoDataHora(periodo.inicio));
    setFim(paraCampoDataHora(periodo.fim));
    setErro(null);
  }, [alvo]);

  const ocupados = useMemo(
    () =>
      agruparReservas(reservasAtivas)
        .filter(
          (r) =>
            r.equipamentoId === equipamentoId &&
            r.status === StatusReserva.ATIVA &&
            r.id !== proprioId &&
            r.horaFim.getTime() > Date.now(),
        )
        .slice(0, MAXIMO_OCUPADOS_EXIBIDOS),
    [reservasAtivas, equipamentoId, proprioId],
  );

  function fechar() {
    if (!enviando) aoFechar();
  }

  function traduzirErro(e: unknown): string {
    if (e instanceof PeriodoReservaInvalidoError) {
      if (e.motivo === "longo-demais") return t("erros.longoDemais", { maximo: MAXIMO_DIAS_RESERVA });
      return e.motivo === "inicio-no-passado" ? t("erros.inicioPassado") : t("erros.fimAntes");
    }
    if (e instanceof ConflitoReservaError) {
      const [primeiro] = e.conflitos;
      return primeiro
        ? t("erros.conflito", {
            quem: primeiro.usuarioNome || "—",
            quando: formatarPeriodo(primeiro.horaInicio, primeiro.horaFim),
          })
        : t("erros.inesperado");
    }
    if (e instanceof EquipamentoEmManutencaoError) return t("erros.manutencao");
    if (e instanceof ForaDoPrazoError) return t("erros.prazo");
    if (e instanceof ReservaIniciadaError) return t("erros.iniciada");
    if (e instanceof ReservaDeOutroUsuarioError) return t("erros.outro");
    return t("erros.inesperado");
  }

  async function confirmar() {
    if (!alvo || !usuario) return;
    const periodo = { inicio: deCampoDataHora(inicio), fim: deCampoDataHora(fim) };
    if (!periodo.inicio || !periodo.fim) {
      setErro(t("erros.campos"));
      return;
    }
    setErro(null);
    setEnviando(true);
    try {
      const escolhido = { inicio: periodo.inicio, fim: periodo.fim };
      if (alvo.modo === "nova") {
        await reservaService.reservar(usuario, alvo.equipamento, escolhido, undefined, alvo.para);
        notificar(t("dialogo.sucesso"));
      } else {
        await reservaService.alterar(usuario, alvo.reserva, escolhido);
        notificar(t("dialogo.alterada"));
      }
      aoFechar();
    } catch (e) {
      setErro(traduzirErro(e));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialogo
      aberto={alvo !== null}
      aoFechar={fechar}
      titulo={
        alvo?.modo === "alterar"
          ? t("dialogo.tituloAlterar", { equipamento: equipamentoNome ?? "" })
          : alvo?.para
            ? t("dialogo.tituloNovaPara", {
                equipamento: equipamentoNome ?? "",
                nome: alvo.para.nome,
              })
            : t("dialogo.tituloNova", { equipamento: equipamentoNome ?? "" })
      }
      descricao={t("dialogo.descricao")}
      rodape={
        <>
          <Botao variante="contorno" onClick={fechar} disabled={enviando}>
            {t("dialogo.cancelar")}
          </Botao>
          <Botao variante="ouro" onClick={confirmar} carregando={enviando}>
            {alvo?.modo === "alterar" ? t("dialogo.confirmarAlterar") : t("dialogo.confirmar")}
          </Botao>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo
          type="datetime-local"
          rotulo={t("dialogo.inicio")}
          value={inicio}
          onChange={(e) => setInicio(e.target.value)}
          classeContainer="bg-white"
        />
        <Campo
          type="datetime-local"
          rotulo={t("dialogo.fim")}
          value={fim}
          min={inicio || undefined}
          onChange={(e) => setFim(e.target.value)}
          classeContainer="bg-white"
        />
      </div>

      <section className="mt-5">
        <h3 className="mb-2 text-xs font-extrabold uppercase tracking-[0.08em] text-tinta-fraca">
          {t("dialogo.ocupados")}
        </h3>
        {ocupados.length === 0 ? (
          <p className="text-[13px] font-semibold text-tinta-suave">{t("dialogo.nenhumOcupado")}</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {ocupados.map((r) => (
              <li
                key={r.id}
                className="flex items-center gap-2.5 rounded-[11px] bg-areia-cartao px-3 py-2 text-[13px] font-semibold text-tinta-media"
              >
                <CalendarClock aria-hidden className="h-4 w-4 shrink-0 text-ouro-texto" />
                <span className="flex-1">{formatarPeriodo(r.horaInicio, r.horaFim)}</span>
                <span className="truncate text-tinta-suave">{r.usuarioNome}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {erro && <Alerta className="mt-4">{erro}</Alerta>}
    </Dialogo>
  );
}
