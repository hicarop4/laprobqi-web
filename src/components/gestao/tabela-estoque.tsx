"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { FileUp, Plus, RotateCcw, Save, Search, Trash2 } from "lucide-react";

import { ProdutoInvalidoError, produtoService } from "@/services/produto.service";
import { useTempoReal } from "@/hooks/use-tempo-real";
import { useAutor } from "@/hooks/use-autor";
import {
  CODIGOS_CATEGORIA,
  UNIDADES_PRODUTO,
  filtrarProdutos,
  lerQuantidade,
  normalizarUnidade,
  type CodigoCategoria,
  type Produto,
  type UnidadeProduto,
} from "@/models/produto";
import { dataNoLaboratorio, instanteNoLaboratorio } from "@/models/fuso-laboratorio";
import { planejarImportacaoProdutos } from "@/models/importacao";
import { FormularioProduto } from "@/components/estoque/formulario-produto";
import { DialogoImportacao } from "@/components/gestao/dialogo-importacao";
import { DialogoConfirmacao } from "@/components/ui/dialogo-confirmacao";
import { Botao } from "@/components/ui/botao";
import { Campo } from "@/components/ui/campo";
import { Alerta } from "@/components/ui/alerta";
import { Esqueleto } from "@/components/ui/esqueleto";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { notificar } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

/** Classe comum das células editáveis: compactas, para caber numa linha. */
export const CLASSE_CELULA =
  "h-9 w-full rounded-[9px] border-[1.5px] border-contorno-forte bg-white px-2.5 text-[13px] text-tinta outline-none transition-colors focus:border-vinho";

interface Rascunho {
  nome: string;
  codigo: CodigoCategoria;
  quantidade: string;
  unidade: UnidadeProduto | "";
  validade: string;
  minimo: string;
}

function rascunhoDe(p: Produto): Rascunho {
  return {
    nome: p.nome,
    codigo: p.codigo as CodigoCategoria,
    quantidade: String(p.quantidade),
    unidade: normalizarUnidade(p.unidade) ?? "",
    validade: p.validade ? dataNoLaboratorio(p.validade) : "",
    minimo: p.quantidadeMinima !== undefined ? String(p.quantidadeMinima) : "",
  };
}

/**
 * O que o rascunho significa, para comparar: "0,3" e "0.3" são a mesma
 * quantidade, e espaços nas pontas do nome somem ao salvar.
 */
function sentido(r: Rascunho): string {
  const numero = (texto: string) => {
    const valor = lerQuantidade(texto);
    return valor === null ? texto.trim() : String(valor);
  };
  return JSON.stringify({
    ...r,
    nome: r.nome.trim(),
    quantidade: numero(r.quantidade),
    minimo: numero(r.minimo),
  });
}

/**
 * CAMADA DE APRESENTAÇÃO — estoque em tabela, na Gestão do Coordenador.
 * Cada linha edita no lugar: ao mudar algum campo aparecem "Salvar" e
 * "Desfazer". A quantidade digitada aqui vale como ajuste de inventário (o
 * total contado), diferente da entrada e saída do módulo de estoque.
 */
export function TabelaEstoque() {
  const autor = useAutor();
  const t = useTranslations("gestao");
  const tCategorias = useTranslations("estoque.categorias");
  const { dados, carregando, erro } = useTempoReal(produtoService.escutar, []);
  const [busca, setBusca] = useState("");
  const [cadastrando, setCadastrando] = useState(false);
  const [importando, setImportando] = useState(false);
  const [excluindo, setExcluindo] = useState<Produto | null>(null);
  const produtos = useMemo(() => filtrarProdutos(dados ?? [], busca), [dados, busca]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Campo
          type="search"
          rotulo={t("buscarProduto")}
          rotuloOculto
          icone={Search}
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder={t("buscarProduto")}
          className="w-full max-w-sm"
          classeContainer="h-[46px]"
        />
        <div className="flex flex-wrap gap-2">
          <Botao variante="contorno" onClick={() => setImportando(true)}>
            <FileUp aria-hidden className="h-[18px] w-[18px]" />
            {t("importarCsv")}
          </Botao>
          <Botao variante="primario" onClick={() => setCadastrando(true)}>
            <Plus aria-hidden className="h-[18px] w-[18px]" />
            {t("novoProduto")}
          </Botao>
        </div>
      </div>

      {erro && <Alerta>{t("erroCarregar")}</Alerta>}
      {carregando && <Esqueleto className="h-64" />}
      {!carregando && !erro && produtos.length === 0 && (
        <EstadoVazio titulo={busca ? t("vazioBusca", { termo: busca }) : t("vazioEstoque")} />
      )}

      {!carregando && !erro && produtos.length > 0 && (
        <div className="relative overflow-x-auto rounded-cartao border border-contorno bg-white">
          <table className="w-full min-w-[1080px] text-left">
            <thead className="bg-areia-cartao text-[11.5px] font-extrabold uppercase tracking-[0.06em] text-tinta-fraca">
              <tr>
                <th className="min-w-[240px] px-3 py-2.5">{t("colunas.nome")}</th>
                <th className="w-[190px] px-2 py-2.5">{t("colunas.categoria")}</th>
                <th className="w-[100px] px-2 py-2.5">{t("colunas.quantidade")}</th>
                <th className="w-[96px] px-2 py-2.5">{t("colunas.unidade")}</th>
                <th className="w-[150px] px-2 py-2.5">{t("colunas.validade")}</th>
                <th className="w-[96px] px-2 py-2.5">{t("colunas.minimo")}</th>
                <th className="w-[124px] px-3 py-2.5">
                  <span className="sr-only">{t("colunas.acoes")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {produtos.map((p) => (
                <LinhaProduto
                  key={p.id}
                  produto={p}
                  rotuloCategoria={(c) => `${c} — ${tCategorias(c)}`}
                  aoExcluir={() => setExcluindo(p)}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      <FormularioProduto aberto={cadastrando} aoFechar={() => setCadastrando(false)} />
      <DialogoImportacao
        aberto={importando}
        aoFechar={() => setImportando(false)}
        titulo={t("importacao.tituloEstoque")}
        colunas={t("importacao.colunasEstoque")}
        planejar={(tabela) => planejarImportacaoProdutos(tabela, dados ?? [])}
        importar={(linhas) => produtoService.importar(linhas, autor)}
      />
      <DialogoConfirmacao
        aberto={excluindo !== null}
        aoFechar={() => setExcluindo(null)}
        titulo={t("excluirProduto.titulo")}
        descricao={t("excluirProduto.descricao", { nome: excluindo?.nome ?? "" })}
        rotuloConfirmar={t("excluir")}
        rotuloCancelar={t("cancelar")}
        perigo
        aoConfirmar={async () => {
          try {
            await produtoService.excluir(excluindo!, autor);
            notificar(t("excluido"));
          } catch {
            return t("erros.excluir");
          }
        }}
      />
    </div>
  );
}

function LinhaProduto({
  produto,
  rotuloCategoria,
  aoExcluir,
}: {
  produto: Produto;
  rotuloCategoria: (codigo: CodigoCategoria) => string;
  aoExcluir: () => void;
}) {
  const autor = useAutor();
  const t = useTranslations("gestao");
  const original = useMemo(() => rascunhoDe(produto), [produto]);
  const [r, setR] = useState(original);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  // Quando o banco muda, a linha acompanha se não estava sendo editada (outra
  // pessoa mudou) ou se agora bate com o rascunho (o que acabou de ser salvo).
  const [base, setBase] = useState(original);
  if (base !== original) {
    setBase(original);
    if (sentido(r) === sentido(base) || sentido(r) === sentido(original)) setR(original);
  }
  const alterado = sentido(r) !== sentido(original);
  const muda = <K extends keyof Rascunho>(campo: K, valor: Rascunho[K]) =>
    setR((atual) => ({ ...atual, [campo]: valor }));

  async function salvar() {
    setErro(null);
    const quantidade = lerQuantidade(r.quantidade);
    if (quantidade === null) {
      setErro(t("erros.quantidade"));
      return;
    }
    setSalvando(true);
    try {
      await produtoService.editar(produto.id!, {
        nome: r.nome,
        codigo: r.codigo,
        unidade: r.unidade as UnidadeProduto,
        validade: r.validade ? (instanteNoLaboratorio(r.validade) ?? new Date(Number.NaN)) : null,
        observacoes: produto.observacoes,
        quantidadeMinima: r.minimo.trim() ? (lerQuantidade(r.minimo) ?? Number.NaN) : undefined,
      });
      if (quantidade !== produto.quantidade) {
        await produtoService.ajustarQuantidade(produto, quantidade, autor);
      }
      notificar(t("salvo", { nome: r.nome }));
    } catch (e) {
      setErro(
        e instanceof ProdutoInvalidoError ? t(`erros.produto.${e.motivo}`) : t("erros.salvar"),
      );
    } finally {
      setSalvando(false);
    }
  }

  const rotulo = (campo: string) =>
    t("celula", { campo: t(`colunas.${campo}`), nome: produto.nome });

  return (
    <>
      <tr
        className={cn("border-t border-contorno-suave align-middle", alterado && "bg-ouro-tint/30")}
      >
        <td className="px-3 py-2">
          <input
            aria-label={rotulo("nome")}
            value={r.nome}
            onChange={(e) => muda("nome", e.target.value)}
            className={CLASSE_CELULA}
          />
        </td>
        <td className="px-2 py-2">
          <select
            aria-label={rotulo("categoria")}
            value={r.codigo}
            onChange={(e) => muda("codigo", e.target.value as CodigoCategoria)}
            className={CLASSE_CELULA}
          >
            {CODIGOS_CATEGORIA.map((c) => (
              <option key={c} value={c}>
                {rotuloCategoria(c)}
              </option>
            ))}
          </select>
        </td>
        <td className="px-2 py-2">
          <input
            aria-label={rotulo("quantidade")}
            inputMode="decimal"
            value={r.quantidade}
            onChange={(e) => muda("quantidade", e.target.value)}
            className={CLASSE_CELULA}
          />
        </td>
        <td className="px-2 py-2">
          <select
            aria-label={rotulo("unidade")}
            value={r.unidade}
            onChange={(e) => muda("unidade", e.target.value as UnidadeProduto)}
            className={cn(CLASSE_CELULA, !r.unidade && "border-ouro text-ouro-texto")}
          >
            <option value="" disabled>
              {produto.unidade || "—"}
            </option>
            {UNIDADES_PRODUTO.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </td>
        <td className="px-2 py-2">
          <input
            aria-label={rotulo("validade")}
            type="date"
            value={r.validade}
            onChange={(e) => muda("validade", e.target.value)}
            className={CLASSE_CELULA}
          />
        </td>
        <td className="px-2 py-2">
          <input
            aria-label={rotulo("minimo")}
            inputMode="decimal"
            value={r.minimo}
            onChange={(e) => muda("minimo", e.target.value)}
            className={CLASSE_CELULA}
          />
        </td>
        <td className="px-3 py-2">
          <div className="flex justify-end gap-1">
            {alterado ? (
              <>
                <Botao
                  variante="primario"
                  tamanho="sm"
                  onClick={salvar}
                  carregando={salvando}
                  aria-label={t("salvarLinha", { nome: produto.nome })}
                  title={t("salvarLinha", { nome: produto.nome })}
                  className="px-2.5"
                >
                  {!salvando && <Save aria-hidden className="h-4 w-4" />}
                </Botao>
                <Botao
                  variante="fantasma"
                  tamanho="sm"
                  onClick={() => {
                    setR(original);
                    setErro(null);
                  }}
                  disabled={salvando}
                  aria-label={t("desfazer", { nome: produto.nome })}
                  title={t("desfazer", { nome: produto.nome })}
                  className="px-2.5"
                >
                  <RotateCcw aria-hidden className="h-4 w-4" />
                </Botao>
              </>
            ) : (
              <Botao
                variante="fantasma"
                tamanho="sm"
                onClick={aoExcluir}
                aria-label={t("excluirItem", { nome: produto.nome })}
                title={t("excluirItem", { nome: produto.nome })}
                className="px-2.5 hover:bg-negativo/10 hover:text-negativo"
              >
                <Trash2 aria-hidden className="h-4 w-4" />
              </Botao>
            )}
          </div>
        </td>
      </tr>
      {erro && (
        <tr>
          <td colSpan={7} className="px-3 pb-2 text-[12.5px] font-bold text-negativo">
            {erro}
          </td>
        </tr>
      )}
    </>
  );
}
