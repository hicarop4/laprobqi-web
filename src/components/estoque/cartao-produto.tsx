"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Minus, Pencil, Plus, Trash2, TriangleAlert } from "lucide-react";

import {
  DIAS_ALERTA_VALIDADE,
  abaixoDoMinimo,
  diasParaVencer,
  normalizarUnidade,
  podeRegistrarSaida,
  type Produto,
} from "@/models/produto";
import { FUSO_LABORATORIO } from "@/models/fuso-laboratorio";
import type { TipoMovimentacao } from "@/components/estoque/dialogo-movimentacao";
import { Botao } from "@/components/ui/botao";
import { Cartao } from "@/components/ui/cartao";
import { Selo } from "@/components/ui/selo";

/** O que o cartão pede ao painel: abrir a janela certa para o produto. */
export interface AcoesProduto {
  aoMovimentar: (produto: Produto, tipo: TipoMovimentacao) => void;
  aoEditar: (produto: Produto) => void;
  aoExcluir: (produto: Produto) => void;
}

/** Quantidade com a unidade do produto, no formato do idioma (RF-11). */
export function useFormatarQuantidade() {
  const formatar = useFormatter();
  return (quantidade: number, unidade: string) =>
    `${formatar.number(quantidade, { maximumFractionDigits: 3 })} ${unidade}`.trim();
}

/**
 * CAMADA DE APRESENTAÇÃO — um produto do inventário. Os selos são os alertas
 * visuais do RF-12 (caso de uso Gerenciar estoque, fluxo 5a); os botões levam
 * às entradas e saídas, na unidade do produto.
 */
export function CartaoProduto({ produto, acoes }: { produto: Produto; acoes: AcoesProduto }) {
  const t = useTranslations("estoque");
  const formatar = useFormatter();
  const formatarQuantidade = useFormatarQuantidade();
  const dias = diasParaVencer(produto);
  const baixo = abaixoDoMinimo(produto);
  const unidadeForaPadrao = produto.unidade !== normalizarUnidade(produto.unidade);

  return (
    <Cartao como="li" tom="branco" className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-tinta-fraca">
            <span
              aria-hidden
              className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/10"
              style={{ backgroundColor: produto.hexColor }}
            />
            {produto.codigo} · {t(`categorias.${produto.codigo}`)}
          </p>
          <h3 className="mt-1 text-[15px] font-extrabold leading-snug text-tinta">{produto.nome}</h3>
        </div>
        <p className="shrink-0 text-right text-[19px] font-extrabold tracking-tight text-tinta">
          {formatarQuantidade(produto.quantidade, produto.unidade)}
        </p>
      </div>

      {(baixo || (dias !== null && dias <= DIAS_ALERTA_VALIDADE)) && (
        <div className="flex flex-wrap gap-1.5">
          {baixo && <Selo tom="negativo">{t("selos.abaixoMinimo")}</Selo>}
          {dias !== null && dias < 0 && <Selo tom="negativo">{t("selos.vencido")}</Selo>}
          {dias !== null && dias >= 0 && dias <= DIAS_ALERTA_VALIDADE && (
            <Selo tom="ouro">{t("selos.venceEm", { dias })}</Selo>
          )}
        </div>
      )}

      <dl className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] font-semibold text-tinta-suave">
        <div>
          <dt className="sr-only">{t("form.validade")}</dt>
          <dd>
            {produto.validade
              ? t("validade", {
                  data: formatar.dateTime(produto.validade, {
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                    timeZone: FUSO_LABORATORIO,
                  }),
                })
              : t("semValidade")}
          </dd>
        </div>
        {produto.quantidadeMinima !== undefined && (
          <div>
            <dt className="sr-only">{t("form.minimo")}</dt>
            <dd>
              {t("minimo", {
                quantidade: formatarQuantidade(produto.quantidadeMinima, produto.unidade),
              })}
            </dd>
          </div>
        )}
      </dl>

      {produto.observacoes && (
        <p className="text-[12.5px] font-semibold leading-relaxed text-tinta-suave">
          {produto.observacoes}
        </p>
      )}

      {unidadeForaPadrao && (
        <p className="flex items-start gap-1.5 text-[12px] font-bold text-ouro-texto">
          <TriangleAlert aria-hidden className="mt-px h-[14px] w-[14px] shrink-0" />
          {t("unidadeForaPadrao", { unidade: produto.unidade || "—" })}
        </p>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
        <Botao variante="primario" tamanho="sm" onClick={() => acoes.aoMovimentar(produto, "entrada")}>
          <Plus aria-hidden className="h-4 w-4" />
          {t("acoes.entrada")}
        </Botao>
        <Botao
          variante="contorno"
          tamanho="sm"
          onClick={() => acoes.aoMovimentar(produto, "saida")}
          disabled={!podeRegistrarSaida(produto)}
        >
          <Minus aria-hidden className="h-4 w-4" />
          {t("acoes.saida")}
        </Botao>
        <Botao variante="fantasma" tamanho="sm" onClick={() => acoes.aoEditar(produto)}>
          <Pencil aria-hidden className="h-4 w-4" />
          {t("acoes.editar")}
        </Botao>
        <Botao
          variante="fantasma"
          tamanho="sm"
          onClick={() => acoes.aoExcluir(produto)}
          aria-label={t("acoes.excluir", { nome: produto.nome })}
          title={t("acoes.excluir", { nome: produto.nome })}
          className="ml-auto hover:bg-negativo/10 hover:text-negativo"
        >
          <Trash2 aria-hidden className="h-4 w-4" />
        </Botao>
      </div>
    </Cartao>
  );
}
