"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Download, Plus } from "lucide-react";

import { produtoService } from "@/services/produto.service";
import { useTempoReal } from "@/hooks/use-tempo-real";
import { useAutor } from "@/hooks/use-autor";
import { linhasInventario, temAlerta, type Produto } from "@/models/produto";
import { dataNoLaboratorio } from "@/models/fuso-laboratorio";
import { baixarCsv, gerarCsv } from "@/lib/csv";
import { ListaProdutos } from "@/components/estoque/lista-produtos";
import { AlertasEstoque } from "@/components/estoque/alertas-estoque";
import { DialogoMovimentacao, type AlvoMovimentacao } from "@/components/estoque/dialogo-movimentacao";
import { FormularioProduto } from "@/components/estoque/formulario-produto";
import type { AcoesProduto } from "@/components/estoque/cartao-produto";
import { DialogoConfirmacao } from "@/components/ui/dialogo-confirmacao";
import { Abas, idAba } from "@/components/ui/abas";
import { Botao } from "@/components/ui/botao";
import { Alerta } from "@/components/ui/alerta";
import { notificar } from "@/components/ui/toast";

type Visao = "inventario" | "alertas";

/**
 * Módulo de estoque de reagentes (RF-11 a RF-13): o inventário com busca e
 * filtro por categoria, e os alertas de validade e estoque mínimo. O
 * inventário é escutado uma vez aqui e repassado às duas visões, e as janelas
 * de cadastro, movimentação e exclusão também ficam aqui.
 */
export function PainelEstoque({
  buscaInicial = "",
  visaoInicial = "inventario",
}: {
  buscaInicial?: string;
  visaoInicial?: Visao;
}) {
  const t = useTranslations("estoque");
  const autor = useAutor();
  const [visao, setVisao] = useState<Visao>(visaoInicial);
  const [formulario, setFormulario] = useState<{ produto?: Produto } | null>(null);
  const [movimentacao, setMovimentacao] = useState<AlvoMovimentacao | null>(null);
  const [excluindo, setExcluindo] = useState<Produto | null>(null);
  const { dados, carregando, erro } = useTempoReal(produtoService.escutar, []);
  const produtos = dados ?? [];

  const acoes: AcoesProduto = {
    aoMovimentar: (produto, tipo) => setMovimentacao({ produto, tipo }),
    aoEditar: (produto) => setFormulario({ produto }),
    aoExcluir: setExcluindo,
  };

  function exportar() {
    if (produtos.length === 0) {
      notificar(t("exportarVazio"), "erro");
      return;
    }
    const csv = gerarCsv(t.raw("csv.cabecalho") as string[], linhasInventario(produtos));
    baixarCsv(`${t("csv.arquivo")}_${dataNoLaboratorio(new Date())}.csv`, csv);
    notificar(t("exportado"));
  }

  async function excluir(): Promise<string | void> {
    try {
      await produtoService.excluir(excluindo!, autor);
      notificar(t("excluir.excluido"));
    } catch {
      return t("excluir.erro");
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Abas<Visao>
          rotulo={t("abas.rotulo")}
          ativa={visao}
          aoTrocar={setVisao}
          abas={[
            { chave: "inventario", rotulo: t("abas.inventario") },
            {
              chave: "alertas",
              rotulo: t("abas.alertas"),
              contagem: dados ? produtos.filter((p) => temAlerta(p)).length : undefined,
            },
          ]}
          className="w-full sm:w-auto sm:min-w-[320px]"
        />
        <div className="flex flex-wrap gap-2">
          <Botao variante="contorno" onClick={exportar} disabled={!dados}>
            <Download aria-hidden className="h-[18px] w-[18px]" />
            {t("exportar")}
          </Botao>
          <Botao variante="primario" onClick={() => setFormulario({})}>
            <Plus aria-hidden className="h-[18px] w-[18px]" />
            {t("novo")}
          </Botao>
        </div>
      </div>

      {erro && <Alerta>{t("erroCarregar")}</Alerta>}

      {!erro && (
        <div role="tabpanel" aria-labelledby={idAba(visao)}>
          {visao === "inventario" ? (
            <ListaProdutos
              // Nova busca vinda da barra superior recomeça o filtro.
              key={buscaInicial}
              buscaInicial={buscaInicial}
              produtos={produtos}
              carregando={carregando}
              acoes={acoes}
            />
          ) : (
            <AlertasEstoque produtos={produtos} carregando={carregando} acoes={acoes} />
          )}
        </div>
      )}

      <FormularioProduto
        aberto={formulario !== null}
        produto={formulario?.produto}
        aoFechar={() => setFormulario(null)}
      />
      <DialogoMovimentacao alvo={movimentacao} aoFechar={() => setMovimentacao(null)} />
      <DialogoConfirmacao
        aberto={excluindo !== null}
        aoFechar={() => setExcluindo(null)}
        titulo={t("excluir.titulo")}
        descricao={t("excluir.descricao", { nome: excluindo?.nome ?? "" })}
        rotuloConfirmar={t("excluir.confirmar")}
        rotuloCancelar={t("excluir.cancelar")}
        perigo
        aoConfirmar={excluir}
      />
    </div>
  );
}
