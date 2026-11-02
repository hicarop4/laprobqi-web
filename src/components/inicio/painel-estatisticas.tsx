"use client";

import { useTranslations } from "next-intl";
import { BarChart3, CalendarDays, Clock, FlaskConical, type LucideIcon } from "lucide-react";

import { equipamentoService } from "@/services/equipamento.service";
import { reservaService } from "@/services/reserva.service";
import { produtoService } from "@/services/produto.service";
import { useTempoReal } from "@/hooks/use-tempo-real";
import { statusExibido } from "@/models/equipamento";
import { abaixoDoMinimo, validadeProxima } from "@/models/produto";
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
 * Equipamentos e estoque são calculados a partir de dados reais. Os demais
 * aparecem como "—" e dizem qual módulo falta, em vez de exibir valores
 * fictícios: um painel que inventa números não serve
 * nem para o laboratório nem para a avaliação de usabilidade do TCC.
 *
 * O contador acompanha o banco em tempo real (RNF-06): quando alguém reserva
 * ou libera um equipamento, o número muda sem recarregar.
 */
export function PainelEstatisticas() {
  const t = useTranslations("inicio.estatisticas");
  const { dados: equipamentos, erro } = useTempoReal(equipamentoService.escutar, []);
  const { dados: reservas } = useTempoReal(reservaService.escutarAtivas, []);
  const { dados: produtos, erro: erroProdutos } = useTempoReal(produtoService.escutar, []);

  // Mesmo cálculo da tela de equipamentos: o status gravado não muda a cada
  // reserva (ver `statusExibido`).
  const status = equipamentos?.map((e) => statusExibido(e, reservas ?? []));
  const emUso = status?.filter((s) => s === "EM_USO").length ?? null;
  const reservados = status?.filter((s) => s === "RESERVADO").length ?? 0;

  const estatisticas: Estatistica[] = [
    {
      rotulo: t("presentes"),
      valor: null,
      nota: t("aguardaPresenca"),
      notaClasse: "text-tinta-fraca",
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
      valor: null,
      nota: t("aguardaAprovacoes"),
      notaClasse: "text-tinta-fraca",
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
