"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Scale } from "lucide-react";

import {
  EstoqueInsuficienteError,
  QuantidadeInvalidaError,
  produtoService,
} from "@/services/produto.service";
import { useAutor } from "@/hooks/use-autor";
import { ProdutoNaoEncontradoError } from "@/repositories/produto.repository";
import { lerQuantidade, type Produto } from "@/models/produto";
import { useFormatarQuantidade } from "@/components/estoque/cartao-produto";
import { Dialogo } from "@/components/ui/dialogo";
import { Botao } from "@/components/ui/botao";
import { Campo } from "@/components/ui/campo";
import { Alerta } from "@/components/ui/alerta";
import { notificar } from "@/components/ui/toast";

export type TipoMovimentacao = "entrada" | "saida";

export interface AlvoMovimentacao {
  produto: Produto;
  tipo: TipoMovimentacao;
}

const ID_FORMULARIO = "formulario-movimentacao";

/**
 * Entrada ou saída de quantidade (RF-11; caso de uso Gerenciar estoque, passo
 * 4). A unidade do produto aparece junto ao campo, para não haver dúvida entre
 * "1 pote" e "1 g". A saída maior que o estoque é recusada pelo service com o
 * total do banco (fluxo 4a).
 */
export function DialogoMovimentacao({
  alvo,
  aoFechar,
}: {
  alvo: AlvoMovimentacao | null;
  aoFechar: () => void;
}) {
  const autor = useAutor();
  const t = useTranslations("estoque.movimentacao");
  const formatarQuantidade = useFormatarQuantidade();
  const [texto, setTexto] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!alvo) return;
    setTexto("");
    setErro(null);
  }, [alvo]);

  function fechar() {
    if (!salvando) aoFechar();
  }

  async function registrar(e: React.FormEvent) {
    e.preventDefault();
    if (!alvo?.produto.id) return;
    const { produto, tipo } = alvo;
    setErro(null);
    setSalvando(true);
    try {
      const quantidade = lerQuantidade(texto) ?? Number.NaN;
      const nova =
        tipo === "entrada"
          ? await produtoService.registrarEntrada(produto, quantidade, autor)
          : await produtoService.registrarSaida(produto, quantidade, autor);
      notificar(t("sucesso", { nome: produto.nome, quantidade: formatarQuantidade(nova, produto.unidade) }));
      aoFechar();
    } catch (falha) {
      if (falha instanceof QuantidadeInvalidaError) setErro(t("erros.invalida"));
      else if (falha instanceof EstoqueInsuficienteError) {
        setErro(
          t("erros.insuficiente", {
            quantidade: formatarQuantidade(falha.disponivel, produto.unidade),
          }),
        );
      } else if (falha instanceof ProdutoNaoEncontradoError) setErro(t("erros.naoEncontrado"));
      else setErro(t("erros.salvar"));
    } finally {
      setSalvando(false);
    }
  }

  const titulo = alvo?.tipo === "saida" ? t("tituloSaida") : t("tituloEntrada");

  return (
    <Dialogo
      aberto={alvo !== null}
      aoFechar={fechar}
      titulo={titulo}
      descricao={
        alvo
          ? t("descricao", {
              nome: alvo.produto.nome,
              quantidade: formatarQuantidade(alvo.produto.quantidade, alvo.produto.unidade),
            })
          : undefined
      }
      rodape={
        <>
          <Botao variante="contorno" onClick={fechar} disabled={salvando}>
            {t("cancelar")}
          </Botao>
          <Botao type="submit" form={ID_FORMULARIO} variante="ouro" carregando={salvando}>
            {titulo}
          </Botao>
        </>
      }
    >
      <form id={ID_FORMULARIO} onSubmit={registrar} noValidate className="flex flex-col gap-4">
        <div className="flex items-end gap-2.5">
          <Campo
            rotulo={t("quantidade")}
            icone={Scale}
            inputMode="decimal"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder={t("placeholder")}
            autoComplete="off"
            autoFocus
            className="flex-1"
            classeContainer="bg-white"
          />
          <span className="flex h-[50px] min-w-[52px] items-center justify-center rounded-campo bg-vinho-tint px-3 text-[14.5px] font-extrabold text-vinho">
            {alvo?.produto.unidade || "—"}
          </span>
        </div>
        {erro && <Alerta>{erro}</Alerta>}
      </form>
    </Dialogo>
  );
}
