"use client";

import { useEffect, useId, useState } from "react";
import { useTranslations } from "next-intl";
import { FileUp } from "lucide-react";

import { ArquivoNaoCsvError, CsvMalformadoError, decodificarCsv, lerCsv } from "@/lib/csv";
import type { LinhaPlano, PlanoImportacao, SituacaoLinha } from "@/models/importacao";
import type { ResultadoImportacao } from "@/services/produto.service";
import { Dialogo } from "@/components/ui/dialogo";
import { Botao } from "@/components/ui/botao";
import { Alerta } from "@/components/ui/alerta";
import { Selo, type SeloProps } from "@/components/ui/selo";
import { notificar } from "@/components/ui/toast";

const TOM: Record<SituacaoLinha, SeloProps["tom"]> = {
  novo: "positivo",
  atualizar: "ouro",
  igual: "neutro",
  erro: "negativo",
};

/**
 * Importação por CSV da Gestão (estoque ou equipamentos). Lê o arquivo no
 * navegador, mostra o plano linha a linha — o que será criado, atualizado,
 * ignorado por estar igual, ou recusado e por quê — e só grava ao confirmar.
 */
export function DialogoImportacao<T>({
  aberto,
  aoFechar,
  titulo,
  colunas,
  planejar,
  importar,
}: {
  aberto: boolean;
  aoFechar: () => void;
  titulo: string;
  /** Texto com as colunas aceitas, mostrado antes de escolher o arquivo. */
  colunas: string;
  planejar: (tabela: string[][]) => PlanoImportacao<T>;
  importar: (linhas: LinhaPlano<T>[]) => Promise<ResultadoImportacao>;
}) {
  const t = useTranslations("gestao.importacao");
  const idArquivo = useId();
  const [plano, setPlano] = useState<PlanoImportacao<T> | null>(null);
  const [importando, setImportando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!aberto) return;
    setPlano(null);
    setErro(null);
  }, [aberto]);

  async function escolher(arquivo: File | undefined) {
    setErro(null);
    if (!arquivo) return;
    try {
      setPlano(planejar(lerCsv(decodificarCsv(await arquivo.arrayBuffer()))));
    } catch (e) {
      setPlano(null);
      setErro(
        e instanceof ArquivoNaoCsvError
          ? t("erros.excel")
          : e instanceof CsvMalformadoError
            ? t("erros.aspas", { linha: e.linha })
            : t("erros.ler"),
      );
    }
  }

  const linhas = plano?.ok ? plano.linhas : [];
  const gravaveis = linhas.filter((l) => l.situacao === "novo" || l.situacao === "atualizar");
  const contagem = (s: SituacaoLinha) => linhas.filter((l) => l.situacao === s).length;

  async function confirmar() {
    setImportando(true);
    try {
      const { gravados, falhas } = await importar(gravaveis);
      if (falhas.length === 0) {
        notificar(t("sucesso", { n: gravados }));
        aoFechar();
      } else {
        setErro(
          t("falhas", {
            n: falhas.length,
            linhas: falhas.map((f) => f.linha).join(", "),
          }),
        );
        setPlano(null);
      }
    } catch {
      setErro(t("erros.importar"));
    } finally {
      setImportando(false);
    }
  }

  return (
    <Dialogo
      aberto={aberto}
      aoFechar={() => !importando && aoFechar()}
      titulo={titulo}
      descricao={colunas}
      className="max-w-2xl"
      rodape={
        <>
          <Botao variante="contorno" onClick={aoFechar} disabled={importando}>
            {t("cancelar")}
          </Botao>
          <Botao
            variante="ouro"
            onClick={confirmar}
            carregando={importando}
            disabled={gravaveis.length === 0}
          >
            {t("confirmar", { n: gravaveis.length })}
          </Botao>
        </>
      }
    >
      <label
        htmlFor={idArquivo}
        className="flex cursor-pointer items-center justify-center gap-2.5 rounded-campo border-[1.5px] border-dashed border-contorno-forte bg-white px-4 py-5 text-[14px] font-bold text-tinta-media transition-colors hover:border-vinho hover:text-vinho"
      >
        <FileUp aria-hidden className="h-5 w-5" />
        {t("escolher")}
      </label>
      <input
        id={idArquivo}
        type="file"
        accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
        className="sr-only"
        onChange={(e) => {
          void escolher(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {plano && !plano.ok && (
        <Alerta className="mt-4">
          {plano.erro === "vazio" ? t("erros.vazio") : t("erros.semColunaNome")}
        </Alerta>
      )}

      {plano?.ok && (
        <>
          <p className="mt-4 text-[13px] font-bold text-tinta-media">
            {t("resumo", {
              novos: contagem("novo"),
              atualizar: contagem("atualizar"),
              iguais: contagem("igual"),
              erros: contagem("erro"),
            })}
          </p>
          <ul className="mt-3 flex max-h-[45vh] flex-col gap-1.5 overflow-auto">
            {linhas.map((l) => (
              <li
                key={l.linha}
                className="flex items-center gap-3 rounded-[11px] bg-areia-cartao px-3 py-2 text-[13px]"
              >
                <span className="w-10 shrink-0 font-bold text-tinta-fraca">{l.linha}</span>
                <span className="min-w-0 flex-1 truncate font-semibold text-tinta">
                  {l.nome || "—"}
                </span>
                <span className="hidden truncate text-tinta-suave sm:block">
                  {l.situacao === "erro"
                    ? t(`erros.linha.${l.erro}`)
                    : l.situacao === "atualizar"
                      ? l.mudancas?.map((m) => t(`campos.${m}`)).join(", ")
                      : ""}
                </span>
                <Selo tom={TOM[l.situacao]}>{t(`situacao.${l.situacao}`)}</Selo>
              </li>
            ))}
          </ul>
        </>
      )}

      {erro && <Alerta className="mt-4">{erro}</Alerta>}
    </Dialogo>
  );
}
