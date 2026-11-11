"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { FlaskConical, Search, Wrench } from "lucide-react";

import { equipamentoService } from "@/services/equipamento.service";
import { produtoService } from "@/services/produto.service";
import { useTempoReal } from "@/hooks/use-tempo-real";
import { filtrarPorNome, type Equipamento } from "@/models/equipamento";
import { filtrarProdutos, type Produto } from "@/models/produto";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/** Resultados por grupo — o suficiente para achar algo sem cobrir a tela. */
const MAXIMO_POR_GRUPO = 5;

/** Menos que isso casaria com quase tudo. */
const MINIMO_CARACTERES = 2;

interface Resultado {
  chave: string;
  rotulo: string;
  href: string;
}

/**
 * Escuta só enquanto a busca está em uso: fora dela, a barra do topo não
 * mantém o inventário e os equipamentos abertos em todas as telas.
 */
function quandoAtivo<T>(
  ativo: boolean,
  escutar: (aoReceber: AoReceber<T[]>, aoFalhar: AoFalhar) => CancelarEscuta,
) {
  return (aoReceber: AoReceber<T[]>, aoFalhar: AoFalhar): CancelarEscuta => {
    if (!ativo) {
      aoReceber([]);
      return () => {};
    }
    return escutar(aoReceber, aoFalhar);
  };
}

/**
 * Busca da barra superior: procura pelo nome em equipamentos e reagentes, sem
 * diferenciar acentos, e leva ao item. O equipamento abre no detalhe; o
 * reagente abre o estoque já filtrado pelo nome.
 */
export function BuscaGlobal() {
  const t = useTranslations("navegacao");
  const router = useRouter();
  const [termo, setTermo] = useState("");
  const [aberta, setAberta] = useState(false);
  const ativo = aberta && termo.trim().length >= MINIMO_CARACTERES;

  const { dados: equipamentos } = useTempoReal<Equipamento[]>(
    quandoAtivo(ativo, equipamentoService.escutar),
    [ativo],
  );
  const { dados: produtos } = useTempoReal<Produto[]>(quandoAtivo(ativo, produtoService.escutar), [
    ativo,
  ]);

  const grupos: { titulo: string; icone: typeof Wrench; itens: Resultado[] }[] = ativo
    ? [
        {
          titulo: t("buscaEquipamentos"),
          icone: Wrench,
          itens: filtrarPorNome(equipamentos ?? [], termo)
            .slice(0, MAXIMO_POR_GRUPO)
            .map((e) => ({ chave: `e-${e.id}`, rotulo: e.nome, href: `/equipamentos/${e.id}` })),
        },
        {
          titulo: t("buscaProdutos"),
          icone: FlaskConical,
          itens: filtrarProdutos(produtos ?? [], termo)
            .slice(0, MAXIMO_POR_GRUPO)
            .map((p) => ({
              chave: `p-${p.id}`,
              rotulo: p.nome,
              href: `/estoque?busca=${encodeURIComponent(p.nome)}`,
            })),
        },
      ].filter((g) => g.itens.length > 0)
    : [];
  const carregou = equipamentos !== undefined && produtos !== undefined;

  function ir(href: string) {
    setAberta(false);
    setTermo("");
    router.push(href);
  }

  return (
    <div
      className="relative hidden w-80 max-w-[42%] sm:block"
      onBlur={(e) => {
        // Fecha só quando o foco sai do conjunto campo + resultados.
        if (!e.currentTarget.contains(e.relatedTarget)) setAberta(false);
      }}
    >
      <label className="flex h-[42px] items-center gap-2.5 rounded-[11px] border border-contorno-forte bg-areia-superficie px-3.5 transition-colors focus-within:border-vinho">
        <Search aria-hidden className="h-[17px] w-[17px] shrink-0 text-tinta-tenue" />
        <span className="sr-only">{t("buscar")}</span>
        <input
          type="search"
          value={termo}
          onChange={(e) => {
            setTermo(e.target.value);
            setAberta(true);
          }}
          onFocus={() => setAberta(true)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setAberta(false);
            const primeiro = grupos[0]?.itens[0];
            if (e.key === "Enter" && primeiro) ir(primeiro.href);
          }}
          placeholder={t("buscarPlaceholder")}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={ativo}
          aria-controls="busca-global-resultados"
          className="w-full border-none bg-transparent text-[13.5px] text-tinta outline-none placeholder:text-tinta-suave"
        />
      </label>

      {ativo && carregou && (
        <div
          id="busca-global-resultados"
          className="absolute inset-x-0 top-[48px] z-40 max-h-[70vh] overflow-auto rounded-cartao border border-contorno bg-white p-2 shadow-painel"
        >
          {grupos.length === 0 ? (
            <p className="px-3 py-2.5 text-[13px] font-semibold text-tinta-suave">
              {t("buscaVazia", { termo: termo.trim() })}
            </p>
          ) : (
            grupos.map(({ titulo, icone: Icone, itens }) => (
              <div key={titulo} className="py-1">
                <p className="px-3 pb-1 pt-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-tinta-fraca">
                  {titulo}
                </p>
                <ul>
                  {itens.map((item) => (
                    <li key={item.chave}>
                      <button
                        type="button"
                        onClick={() => ir(item.href)}
                        className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left text-[13.5px] font-bold text-tinta hover:bg-areia-superficie focus:bg-areia-superficie focus:outline-none"
                      >
                        <Icone aria-hidden className="h-4 w-4 shrink-0 text-vinho" />
                        <span className="truncate">{item.rotulo}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
