"use client";

import { useTranslations } from "next-intl";
import { BarChart3, CalendarDays, Clock, FlaskConical, type LucideIcon } from "lucide-react";

import { equipamentoService } from "@/services/equipamento.service";
import { reservaService } from "@/services/reserva.service";
import { produtoService } from "@/services/produto.service";
import { presencaService } from "@/services/presenca.service";
import { solicitacaoService } from "@/services/solicitacao.service";
import { useTempoReal } from "@/hooks/use-tempo-real";
import { statusExibido } from "@/models/equipamento";
import { abaixoDoMinimo, validadeProxima } from "@/models/produto";
import { StatusPresenca, type PresencaLab } from "@/models/presenca";
import { dataNoLaboratorio } from "@/models/fuso-laboratorio";
import { cn } from "@/lib/utils";

interface Estatistica {
  rotulo: string;
  /** `null` enquanto o módulo que produz o número não existir. */
  valor: number | null;
  nota: string;
  notaClasse: string;
  icone: LucideIcon;
  destaque?: boolean;
}

/**
 * Faixa de estatísticas do painel inicial, conforme o protótipo.
 *
 * Todos os números vêm de dados reais. "Presentes agora" conta quem fez
 * check-in hoje pelo app Android e ainda não saiu; enquanto um número não
 * carrega, ou se a leitura falhar, o card mostra "—" em vez de um valor
 * inventado.
 *
 * O contador acompanha o banco em tempo real (RNF-06): quando alguém reserva
 * ou libera um equipamento, o número muda sem recarregar.
 */
export function PainelEstatisticas() {
  const t = useTranslations("inicio.estatisticas");
  const { dados: equipamentos, erro } = useTempoReal(equipamentoService.escutar, []);
  const { dados: reservas } = useTempoReal(reservaService.escutarAtivas, []);
  const { dados: produtos, erro: erroProdutos } = useTempoReal(produtoService.escutar, []);
  const hoje = dataNoLaboratorio(new Date());
  const { dados: presencasHoje, erro: erroPresencas } = useTempoReal<PresencaLab[]>(
    (aoReceber, aoFalhar) => presencaService.escutarPeriodo(hoje, hoje, aoReceber, aoFalhar),
    [hoje],
  );
  const { dados: pendentes, erro: erroPendentes } = useTempoReal(
    solicitacaoService.escutarPendentes,
    [],
  );

  // Mesmo cálculo da tela de equipamentos: o status gravado não muda a cada
  // reserva (ver `statusExibido`).
  const status = equipamentos?.map((e) => statusExibido(e, reservas ?? []));
  const emUso = status?.filter((s) => s === "EM_USO").length ?? null;
  const reservados = status?.filter((s) => s === "RESERVADO").length ?? 0;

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
    },
    {
      rotulo: t("estoqueBaixo"),
      valor: erroProdutos ? null : (produtos?.filter(abaixoDoMinimo).length ?? null),
      nota: erroProdutos
        ? t("falhaCarregar")
        : t("vencendo", { n: produtos?.filter((p) => validadeProxima(p)).length ?? 0 }),
      notaClasse: erroProdutos ? "text-negativo" : "text-tinta-suave",
      icone: FlaskConical,
      destaque: true,
    },
    {
      rotulo: t("cadastrosPendentes"),
      valor: erroPendentes ? null : (pendentes?.length ?? null),
      nota: erroPendentes ? t("falhaCarregar") : t("pendentes"),
      notaClasse: erroPendentes ? "text-negativo" : "text-tinta-suave",
      icone: BarChart3,
      destaque: true,
    },
  ];

  return (
    <dl className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {estatisticas.map((e) => {
        const Icone = e.icone;
        return (
          <div
            key={e.rotulo}
            className="rounded-cartao border border-contorno bg-areia-cartao p-[18px]"
          >
            <div className="flex items-center justify-between">
              <dt className="text-[12.5px] font-bold text-tinta-suave">{e.rotulo}</dt>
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
            <dd
              className={cn(
                "mt-3 text-[27px] font-extrabold tracking-tight",
                e.valor === null ? "text-tinta-tenue" : "text-tinta",
              )}
            >
              {e.valor ?? "—"}
            </dd>
            <p className={cn("mt-1 text-[11.5px] font-bold", e.notaClasse)}>{e.nota}</p>
          </div>
        );
      })}
    </dl>
  );
}
