"use client";

import { useEffect, useState } from "react";
import { BarChart3, CalendarDays, Clock, FlaskConical, type LucideIcon } from "lucide-react";

import { equipamentoService } from "@/services/equipamento.service";
import { StatusEquipamento } from "@/models/equipamento";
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
 * Só o número de equipamentos é calculado a partir de dados reais — é o único
 * módulo implementado. Os demais aparecem como "—" e dizem qual módulo falta,
 * em vez de exibir valores fictícios: um painel que inventa números não serve
 * nem para o laboratório nem para a avaliação de usabilidade do TCC.
 */
export function PainelEstatisticas() {
  const [emUso, setEmUso] = useState<number | null>(null);
  const [reservados, setReservados] = useState(0);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    let ativo = true;
    equipamentoService
      .listar()
      .then((lista) => {
        if (!ativo) return;
        setEmUso(lista.filter((e) => e.status === StatusEquipamento.EM_USO).length);
        setReservados(lista.filter((e) => e.status === StatusEquipamento.RESERVADO).length);
      })
      .catch(() => {
        if (ativo) setErro(true);
      });
    return () => {
      ativo = false;
    };
  }, []);

  const estatisticas: Estatistica[] = [
    {
      rotulo: "Presentes agora",
      valor: null,
      nota: "aguarda o módulo de presença",
      notaClasse: "text-tinta-fraca",
      icone: Clock,
    },
    {
      rotulo: "Equip. em uso",
      valor: erro ? null : emUso,
      nota: erro ? "falha ao carregar" : `${reservados} reservados`,
      notaClasse: erro ? "text-negativo" : "text-tinta-suave",
      icone: CalendarDays,
    },
    {
      rotulo: "Estoque baixo",
      valor: null,
      nota: "aguarda o módulo de estoque",
      notaClasse: "text-tinta-fraca",
      icone: FlaskConical,
      destaque: true,
    },
    {
      rotulo: "Cadastros pend.",
      valor: null,
      nota: "aguarda o módulo de aprovações",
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
