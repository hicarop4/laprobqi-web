"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  BarChart3,
  CalendarDays,
  ChevronRight,
  Clock,
  FlaskConical,
  type LucideIcon,
} from "lucide-react";

import { equipamentoService } from "@/services/equipamento.service";
import { reservaService } from "@/services/reserva.service";
import { produtoService } from "@/services/produto.service";
import { presencaService } from "@/services/presenca.service";
import { solicitacaoService } from "@/services/solicitacao.service";
import { useTempoReal } from "@/hooks/use-tempo-real";
import { useAgora } from "@/hooks/use-agora";
import { useModulosOcultos } from "@/hooks/use-modulos-ocultos";
import { useAuthStore } from "@/stores/auth.store";
import { isCoordenador } from "@/models/usuario";
import { statusExibido } from "@/models/equipamento";
import { abaixoDoMinimo, validadeProxima } from "@/models/produto";
import { StatusPresenca, type PresencaLab } from "@/models/presenca";
import type { SolicitacaoCoordenador } from "@/models/solicitacao";
import { dataNoLaboratorio } from "@/models/fuso-laboratorio";
import { modulosVisiveis, type ChaveModulo } from "@/lib/modulos";
import { cn } from "@/lib/utils";

interface Estatistica {
  rotulo: string;
  /** `null` enquanto o módulo que produz o número não existir. */
  valor: number | null;
  nota: string;
  notaClasse: string;
  icone: LucideIcon;
  destaque?: boolean;
  /** Módulo que detalha o número, e o endereço já filtrado dentro dele. */
  destino?: { modulo: ChaveModulo; href: string };
}

/**
 * Faixa de estatísticas do painel inicial, conforme o protótipo.
 *
 * Todos os números vêm de dados reais. "Presentes agora" conta quem fez
 * check-in hoje pelo app Android e ainda não saiu; enquanto um número não
 * carrega, ou se a leitura falhar, o card mostra "—" em vez de um valor
 * inventado.
 *
 * O contador acompanha o banco em tempo real (RNF-05): quando alguém reserva
 * ou libera um equipamento, o número muda sem recarregar.
 *
 * Cada card leva à tela que explica o número (ex.: "Estoque baixo" abre os
 * alertas do estoque), desde que a pessoa veja esse módulo — o Coordenador
 * pode tê-lo escondido. "Presentes agora" não tem tela: a presença é do app
 * Android.
 */
export function PainelEstatisticas() {
  const t = useTranslations("inicio.estatisticas");
  const coordenador = isCoordenador(useAuthStore((s) => s.usuario));
  const visiveis = new Set(modulosVisiveis(coordenador, useModulosOcultos()).map((m) => m.chave));
  const { dados: equipamentos, erro } = useTempoReal(equipamentoService.escutar, []);
  const { dados: reservas } = useTempoReal(reservaService.escutarAtivas, []);
  const { dados: produtos, erro: erroProdutos } = useTempoReal(produtoService.escutar, []);
  // Muda à meia-noite: a escuta de presenças passa para o dia novo.
  const agora = useAgora();
  const hoje = dataNoLaboratorio(agora);
  const { dados: presencasHoje, erro: erroPresencas } = useTempoReal<PresencaLab[]>(
    (aoReceber, aoFalhar) => presencaService.escutarPeriodo(hoje, hoje, aoReceber, aoFalhar),
    [hoje],
  );
  // Pedidos de perfil Coordenador só interessam ao Coordenador.
  const { dados: pendentes, erro: erroPendentes } = useTempoReal<SolicitacaoCoordenador[]>(
    (aoReceber, aoFalhar) => {
      if (!coordenador) {
        aoReceber([]);
        return () => {};
      }
      return solicitacaoService.escutarPendentes(aoReceber, aoFalhar);
    },
    [coordenador],
  );

  // Mesmo cálculo da tela de equipamentos: o status gravado não muda a cada
  // reserva (ver `statusExibido`).
  const status = equipamentos?.map((e) => statusExibido(e, reservas ?? [], agora));
  const emUso = status?.filter((s) => s === "EM_USO").length ?? null;
  const reservados = status?.filter((s) => s === "RESERVADO").length ?? 0;
  const baixos = produtos?.filter(abaixoDoMinimo).length ?? null;

  const estatisticas: Estatistica[] = [
    {
      rotulo: t("presentes"),
      valor: erroPresencas
        ? null
        : (presencasHoje?.filter((p) => p.status === StatusPresenca.PRESENTE).length ?? null),
      nota: erroPresencas
        ? t("falhaCarregar")
        : t("presentesHoje", { n: presencasHoje?.length ?? 0 }),
      notaClasse: erroPresencas ? "text-negativo" : "text-tinta-suave",
      icone: Clock,
    },
    {
      rotulo: t("equipEmUso"),
      valor: erro ? null : emUso,
      nota: erro ? t("falhaCarregar") : t("reservados", { n: reservados }),
      notaClasse: erro ? "text-negativo" : "text-tinta-suave",
      icone: CalendarDays,
      destino: {
        modulo: "reserva",
        // Sem nada em uso, mas com reservas, mostra as reservadas.
        href: `/equipamentos?status=${emUso === 0 && reservados > 0 ? "RESERVADO" : "EM_USO"}`,
      },
    },
    {
      rotulo: t("estoqueBaixo"),
      valor: erroProdutos ? null : baixos,
      nota: erroProdutos
        ? t("falhaCarregar")
        : t("vencendo", {
            n: produtos?.filter((p) => validadeProxima(p)).length ?? 0,
          }),
      notaClasse: erroProdutos ? "text-negativo" : "text-tinta-suave",
      icone: FlaskConical,
      destaque: true,
      destino: { modulo: "estoque", href: "/estoque?visao=alertas" },
    },
    ...(coordenador
      ? [
          {
            rotulo: t("cadastrosPendentes"),
            valor: erroPendentes ? null : (pendentes?.length ?? null),
            nota: erroPendentes ? t("falhaCarregar") : t("pendentes"),
            notaClasse: erroPendentes ? "text-negativo" : "text-tinta-suave",
            icone: BarChart3,
            destaque: true,
            destino: { modulo: "aprovar" as const, href: "/aprovacoes" },
          },
        ]
      : []),
  ];

  return (
    <ul
      className={cn(
        "mb-7 grid gap-4 sm:grid-cols-2",
        coordenador ? "xl:grid-cols-4" : "xl:grid-cols-3",
      )}
    >
      {estatisticas.map((e, i) => {
        const Icone = e.icone;
        const destino = e.destino && visiveis.has(e.destino.modulo) ? e.destino.href : null;
        // Com três cards (visão do Aluno), o último ocupa a linha toda em
        // duas colunas, em vez de deixar um buraco ao lado.
        const ultimoSozinho = estatisticas.length % 2 === 1 && i === estatisticas.length - 1;
        const conteudo = (
          <>
            <div className="flex items-center justify-between">
              <p className="text-[12.5px] font-bold text-tinta-suave">{e.rotulo}</p>
              <span
                aria-hidden
                className={cn(
                  "flex h-[34px] w-[34px] items-center justify-center rounded-[10px]",
                  e.destaque ? "bg-ouro-tint text-ouro-texto" : "bg-vinho-tint text-vinho",
                )}
              >
                <Icone className="h-[18px] w-[18px]" />
              </span>
            </div>
            <p
              className={cn(
                "mt-3 text-[27px] font-extrabold tracking-tight",
                e.valor === null ? "text-tinta-tenue" : "text-tinta",
              )}
            >
              {e.valor ?? "—"}
            </p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <p className={cn("text-[11.5px] font-bold", e.notaClasse)}>{e.nota}</p>
              {destino && (
                <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-tinta-tenue" />
              )}
            </div>
          </>
        );
        const classe = "block h-full rounded-cartao border border-contorno bg-areia-cartao p-[18px]";
        return (
          <li key={e.rotulo} className={cn(ultimoSozinho && "sm:col-span-2 xl:col-span-1")}>
            {destino ? (
              <Link href={destino} className={cn(classe, "hover:border-ouro-borda")}>
                {conteudo}
              </Link>
            ) : (
              <div className={classe}>{conteudo}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
