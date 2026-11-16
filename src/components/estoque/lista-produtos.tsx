"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Search } from "lucide-react";

import {
  CATEGORIAS_PRODUTO,
  CODIGOS_CATEGORIA,
  filtrarProdutos,
  type CodigoCategoria,
  type Produto,
} from "@/models/produto";
import { CartaoProduto, type AcoesProduto } from "@/components/estoque/cartao-produto";
import { Campo } from "@/components/ui/campo";
import { Esqueleto } from "@/components/ui/esqueleto";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { cn } from "@/lib/utils";

/**
 * Botão de filtro em pílula, como os de status dos equipamentos.
 *
 * `dica` aparece num balão acima da pílula assim que o mouse passa por ela (ou
 * o teclado a foca) — o `title` nativo do navegador demora cerca de um segundo
 * e passa despercebido. O balão é só visual: quem usa leitor de tela recebe o
 * mesmo texto dentro do botão.
 */
export function Pilula({
  ativa,
  onClick,
  children,
  dica,
}: {
  ativa: boolean;
  onClick: () => void;
  children: React.ReactNode;
  dica?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={ativa}
      onClick={onClick}
      className={cn(
        "group relative inline-flex items-center gap-1.5 rounded-full border-[1.5px] px-3.5 py-1.5 text-[12.5px] font-bold",
        ativa
          ? "border-vinho bg-vinho text-white"
          : "border-contorno-forte bg-white text-tinta-media hover:border-vinho/40",
      )}
    >
      {children}
      {dica && (
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-tinta px-2.5 py-1.5 text-[12px] font-semibold text-white group-hover:block group-focus-visible:block"
        >
          {dica}
        </span>
      )}
    </button>
  );
}

/** Grade de cartões ainda sem dados. */
export function EsqueletoProdutos() {
  return (
    <ul aria-hidden className="grid gap-4 sm:grid-cols-2">
      {[0, 1, 2, 3].map((i) => (
        <li key={i}>
          <Esqueleto className="h-[190px]" />
        </li>
      ))}
    </ul>
  );
}

/**
 * CAMADA DE APRESENTAÇÃO — inventário (RF-11): busca por nome e filtro pelas
 * categorias do laboratório, calculados em memória sobre a lista que chega em
 * tempo real.
 */
export function ListaProdutos({
  produtos,
  carregando,
  acoes,
  buscaInicial = "",
}: {
  produtos: Produto[];
  carregando: boolean;
  acoes: AcoesProduto;
  buscaInicial?: string;
}) {
  const t = useTranslations("estoque");
  const [busca, setBusca] = useState(buscaInicial);
  const [categoria, setCategoria] = useState<CodigoCategoria | "TODAS">("TODAS");

  const filtrados = useMemo(
    () => filtrarProdutos(produtos, busca, categoria),
    [produtos, busca, categoria],
  );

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
        <div role="group" aria-label={t("filtroCategoria")} className="flex flex-wrap gap-2">
          <Pilula ativa={categoria === "TODAS"} onClick={() => setCategoria("TODAS")}>
            {t("todas")}
          </Pilula>
          {CODIGOS_CATEGORIA.map((codigo) => (
            <Pilula
              key={codigo}
              ativa={categoria === codigo}
              onClick={() => setCategoria(codigo)}
              dica={t(`categorias.${codigo}`)}
            >
              <span
                aria-hidden
                className="h-2 w-2 rounded-full border border-black/10"
                style={{ backgroundColor: CATEGORIAS_PRODUTO[codigo].hexColor }}
              />
              {codigo}
              <span className="sr-only">{t(`categorias.${codigo}`)}</span>
            </Pilula>
          ))}
        </div>
      </div>

      {carregando && <EsqueletoProdutos />}

      {!carregando && filtrados.length === 0 && (
        <EstadoVazio
          titulo={
            busca
              ? t("vazioBusca", { termo: busca })
              : categoria !== "TODAS"
                ? t("vazioFiltro")
                : t("vazio")
          }
        />
      )}

      {!carregando && filtrados.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2">
          {filtrados.map((produto) => (
            <CartaoProduto key={produto.id} produto={produto} acoes={acoes} />
          ))}
        </ul>
      )}
    </div>
  );
}
