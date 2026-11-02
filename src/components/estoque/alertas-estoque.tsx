"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";

import {
  DIAS_ALERTA_VALIDADE,
  abaixoDoMinimo,
  validadeProxima,
  type Produto,
} from "@/models/produto";
import { CartaoProduto, type AcoesProduto } from "@/components/estoque/cartao-produto";
import { EsqueletoProdutos, Pilula } from "@/components/estoque/lista-produtos";
import { EstadoVazio } from "@/components/ui/estado-vazio";

/** Períodos do filtro de validade, os mesmos do app Android (`AlertActivity`). */
const PERIODOS = [7, 15, DIAS_ALERTA_VALIDADE, 60, 90, null] as const;

/**
 * CAMADA DE APRESENTAÇÃO — alertas do estoque (RF-12): produtos que vencem no
 * período escolhido (já vencidos incluídos), do mais urgente ao menos, e
 * produtos abaixo do estoque mínimo.
 */
export function AlertasEstoque({
  produtos,
  carregando,
  acoes,
}: {
  produtos: Produto[];
  carregando: boolean;
  acoes: AcoesProduto;
}) {
  const t = useTranslations("estoque.alertas");
  const [dias, setDias] = useState<number | null>(DIAS_ALERTA_VALIDADE);

  const porValidade = useMemo(
    () =>
      produtos
        .filter((p) => p.validade && (dias === null || validadeProxima(p, dias)))
        .sort((a, b) => a.validade!.getTime() - b.validade!.getTime()),
    [produtos, dias],
  );
  const abaixo = useMemo(() => produtos.filter(abaixoDoMinimo), [produtos]);

  if (carregando) return <EsqueletoProdutos />;

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="alertas-validade" className="flex flex-col gap-4">
        <div className="flex flex-col gap-3">
          <h2 id="alertas-validade" className="text-[16px] font-extrabold text-tinta">
            {t("validadeTitulo")}
          </h2>
          <div role="group" aria-label={t("periodo")} className="flex flex-wrap items-center gap-2">
            <span className="text-[12.5px] font-bold text-tinta-suave">{t("periodo")}</span>
            {PERIODOS.map((n) => (
              <Pilula key={n ?? "todos"} ativa={dias === n} onClick={() => setDias(n)}>
                {n === null ? t("qualquer") : t("dias", { n })}
              </Pilula>
            ))}
          </div>
        </div>
        {porValidade.length === 0 ? (
          <EstadoVazio titulo={t("validadeVazio")} />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {porValidade.map((produto) => (
              <CartaoProduto key={produto.id} produto={produto} acoes={acoes} />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="alertas-minimo" className="flex flex-col gap-4">
        <h2 id="alertas-minimo" className="text-[16px] font-extrabold text-tinta">
          {t("minimoTitulo")}
        </h2>
        {abaixo.length === 0 ? (
          <EstadoVazio titulo={t("minimoVazio")} />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {abaixo.map((produto) => (
              <CartaoProduto key={produto.id} produto={produto} acoes={acoes} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
