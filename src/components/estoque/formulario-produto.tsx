"use client";

import { useEffect, useId, useState } from "react";
import { useTranslations } from "next-intl";
import { CalendarClock, FlaskConical, Scale, TriangleAlert } from "lucide-react";

import {
  ProdutoInvalidoError,
  produtoService,
  type MotivoProdutoInvalido,
} from "@/services/produto.service";
import {
  CODIGOS_CATEGORIA,
  UNIDADES_PRODUTO,
  lerQuantidade,
  normalizarUnidade,
  type CodigoCategoria,
  type DadosProduto,
  type Produto,
  type UnidadeProduto,
} from "@/models/produto";
import { useAutor } from "@/hooks/use-autor";
import { dataNoLaboratorio, instanteNoLaboratorio } from "@/models/fuso-laboratorio";
import { Dialogo } from "@/components/ui/dialogo";
import { Botao } from "@/components/ui/botao";
import { Campo } from "@/components/ui/campo";
import { Alerta } from "@/components/ui/alerta";
import { notificar } from "@/components/ui/toast";

const ID_FORMULARIO = "formulario-produto";

const CLASSE_ROTULO = "mb-1.5 text-[12.5px] font-bold tracking-wide text-tinta-media";
const CLASSE_SELECAO =
  "h-[50px] rounded-campo border-[1.5px] border-contorno-forte bg-white px-3 text-[14.5px] text-tinta outline-none transition-colors focus:border-vinho";

const CHAVE_ERRO: Record<MotivoProdutoInvalido, string> = {
  "nome-vazio": "nomeVazio",
  "categoria-invalida": "categoriaInvalida",
  "unidade-invalida": "unidadeInvalida",
  "quantidade-invalida": "quantidadeInvalida",
  "minimo-invalido": "minimoInvalido",
  "validade-invalida": "validadeInvalida",
};

/** Número opcional: vazio é `undefined`; texto que não é número, `NaN`. */
function lerOpcional(texto: string): number | undefined {
  return texto.trim() ? (lerQuantidade(texto) ?? Number.NaN) : undefined;
}

/**
 * Cadastro e edição de produto (RF-11; caso de uso Gerenciar estoque, passo
 * 3). A unidade é escolhida na lista padronizada; num produto do Android com
 * unidade em texto livre, a grafia reconhecida já vem escolhida, e a
 * desconhecida ("pote") obriga a escolher. A quantidade só é informada no
 * cadastro: depois, muda por entradas e saídas.
 */
export function FormularioProduto({
  aberto,
  aoFechar,
  produto,
}: {
  aberto: boolean;
  aoFechar: () => void;
  /** Ausente para cadastrar um novo. */
  produto?: Produto;
}) {
  const autor = useAutor();
  const t = useTranslations("estoque");
  const id = useId();
  const [nome, setNome] = useState("");
  const [codigo, setCodigo] = useState<CodigoCategoria>("IND");
  const [quantidade, setQuantidade] = useState("");
  const [unidade, setUnidade] = useState<UnidadeProduto | "">("");
  const [validade, setValidade] = useState("");
  const [minimo, setMinimo] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!aberto) return;
    setNome(produto?.nome ?? "");
    setCodigo(produto?.codigo ? (produto.codigo as CodigoCategoria) : "IND");
    setQuantidade("");
    setUnidade(produto ? (normalizarUnidade(produto.unidade) ?? "") : "");
    setValidade(produto?.validade ? dataNoLaboratorio(produto.validade) : "");
    setMinimo(produto?.quantidadeMinima !== undefined ? String(produto.quantidadeMinima) : "");
    setObservacoes(produto?.observacoes ?? "");
    setErro(null);
  }, [aberto, produto]);

  function fechar() {
    if (!salvando) aoFechar();
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setSalvando(true);
    try {
      const dados: DadosProduto = {
        nome,
        codigo,
        // Vazio é recusado pelo service, que avisa para escolher.
        unidade: unidade as UnidadeProduto,
        validade: validade ? (instanteNoLaboratorio(validade) ?? new Date(Number.NaN)) : null,
        observacoes,
        quantidadeMinima: lerOpcional(minimo),
      };
      if (produto?.id) await produtoService.editar(produto.id, dados);
      else await produtoService.cadastrar(
          { ...dados, quantidade: lerOpcional(quantidade) ?? Number.NaN },
          autor,
        );
      notificar(t("form.salvo"));
      aoFechar();
    } catch (falha) {
      setErro(
        falha instanceof ProdutoInvalidoError
          ? t(`form.erros.${CHAVE_ERRO[falha.motivo]}`)
          : t("form.erros.salvar"),
      );
    } finally {
      setSalvando(false);
    }
  }

  const unidadeOriginal =
    produto && !normalizarUnidade(produto.unidade) ? produto.unidade || "—" : null;

  return (
    <Dialogo
      aberto={aberto}
      aoFechar={fechar}
      titulo={produto ? t("form.tituloEditar") : t("form.tituloNovo")}
      descricao={t("form.descricaoDialogo")}
      rodape={
        <>
          <Botao variante="contorno" onClick={fechar} disabled={salvando}>
            {t("form.cancelar")}
          </Botao>
          <Botao type="submit" form={ID_FORMULARIO} variante="ouro" carregando={salvando}>
            {t("form.salvar")}
          </Botao>
        </>
      }
    >
      <form id={ID_FORMULARIO} onSubmit={salvar} noValidate className="flex flex-col gap-4">
        <Campo
          rotulo={t("form.nome")}
          icone={FlaskConical}
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder={t("form.nomePlaceholder")}
          autoComplete="off"
          classeContainer="bg-white"
        />

        <div className="flex flex-col">
          <label htmlFor={`${id}-categoria`} className={CLASSE_ROTULO}>
            {t("form.categoria")}
          </label>
          <select
            id={`${id}-categoria`}
            value={codigo}
            onChange={(e) => setCodigo(e.target.value as CodigoCategoria)}
            className={CLASSE_SELECAO}
          >
            {CODIGOS_CATEGORIA.map((c) => (
              <option key={c} value={c}>
                {c} — {t(`categorias.${c}`)}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {!produto && (
            <Campo
              rotulo={t("form.quantidade")}
              icone={Scale}
              inputMode="decimal"
              value={quantidade}
              onChange={(e) => setQuantidade(e.target.value)}
              placeholder="0"
              autoComplete="off"
              classeContainer="bg-white"
            />
          )}
          <div className="flex flex-col">
            <label htmlFor={`${id}-unidade`} className={CLASSE_ROTULO}>
              {t("form.unidade")}
            </label>
            <select
              id={`${id}-unidade`}
              value={unidade}
              onChange={(e) => setUnidade(e.target.value as UnidadeProduto)}
              className={CLASSE_SELECAO}
            >
              <option value="" disabled>
                {t("form.unidadeEscolha")}
              </option>
              {UNIDADES_PRODUTO.map((u) => (
                <option key={u} value={u}>
                  {t(`unidades.${u}`)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {unidadeOriginal && (
          <p className="-mt-2 flex items-start gap-1.5 text-[12px] font-bold text-ouro-texto">
            <TriangleAlert aria-hidden className="mt-px h-[14px] w-[14px] shrink-0" />
            {t("unidadeForaPadrao", { unidade: unidadeOriginal })}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Campo
            type="date"
            rotulo={t("form.validade")}
            icone={CalendarClock}
            value={validade}
            onChange={(e) => setValidade(e.target.value)}
            classeContainer="bg-white"
          />
          <div className="flex flex-col">
            <Campo
              rotulo={t("form.minimo")}
              icone={Scale}
              inputMode="decimal"
              value={minimo}
              onChange={(e) => setMinimo(e.target.value)}
              autoComplete="off"
              aria-describedby={`${id}-minimo-ajuda`}
              classeContainer="bg-white"
            />
            <p id={`${id}-minimo-ajuda`} className="mt-1.5 text-xs font-semibold text-tinta-suave">
              {t("form.minimoAjuda")}
            </p>
          </div>
        </div>

        <div className="flex flex-col">
          <label htmlFor={`${id}-obs`} className={CLASSE_ROTULO}>
            {t("form.observacoes")}
          </label>
          <textarea
            id={`${id}-obs`}
            value={observacoes}
            onChange={(e) => setObservacoes(e.target.value)}
            placeholder={t("form.observacoesPlaceholder")}
            rows={3}
            className="resize-y rounded-campo border-[1.5px] border-contorno-forte bg-white px-3.5 py-3 text-[14.5px] text-tinta outline-none transition-colors placeholder:text-tinta-suave focus:border-vinho"
          />
        </div>

        {erro && <Alerta>{erro}</Alerta>}
      </form>
    </Dialogo>
  );
}
