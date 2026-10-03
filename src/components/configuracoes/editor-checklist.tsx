"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { ListChecks, Plus, X } from "lucide-react";

import { ChecklistInvalidoError, checklistService } from "@/services/checklist.service";
import { useTempoReal } from "@/hooks/use-tempo-real";
import { useAuthStore } from "@/stores/auth.store";
import { MAXIMO_CARACTERES_ITEM, MAXIMO_ITENS_CHECKLIST } from "@/models/checklist";
import { Botao } from "@/components/ui/botao";
import { Campo } from "@/components/ui/campo";
import { Cartao, TituloCartao } from "@/components/ui/cartao";
import { Alerta } from "@/components/ui/alerta";
import { Esqueleto } from "@/components/ui/esqueleto";
import { notificar } from "@/components/ui/toast";

/**
 * Edição dos itens do checklist de limpeza, exclusiva do Coordenador (caso de
 * uso Registrar presença). Os itens valem para todos no próximo check-out.
 */
export function EditorChecklist() {
  const t = useTranslations("configuracoes.checklist");
  const coordenador = useAuthStore((s) => s.usuario);
  const { dados, carregando, erro: erroCarregar } = useTempoReal(checklistService.escutar, []);

  // Rascunho local: começa com a lista do banco e só volta a ela depois de
  // salvar, para uma alteração feita por outro Coordenador não apagar a edição.
  const [itens, setItens] = useState<string[] | null>(null);
  const [novo, setNovo] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (dados && itens === null) setItens(dados.itens);
  }, [dados, itens]);

  function adicionar(e: FormEvent) {
    e.preventDefault();
    const item = novo.trim();
    if (!item || !itens) return;
    setItens([...itens, item]);
    setNovo("");
  }

  function remover(indice: number) {
    setItens((atual) => atual?.filter((_, i) => i !== indice) ?? atual);
  }

  async function salvar() {
    if (!itens || !coordenador) return;
    setErro(null);
    setSalvando(true);
    try {
      setItens(await checklistService.salvar(itens, coordenador.id));
      notificar(t("salvo"));
    } catch (e) {
      if (e instanceof ChecklistInvalidoError) {
        if (e.motivo === "vazio") setErro(t("erros.vazio"));
        else if (e.motivo === "itens-demais")
          setErro(t("erros.itensDemais", { maximo: MAXIMO_ITENS_CHECKLIST }));
        else setErro(t("erros.itemLongo", { maximo: MAXIMO_CARACTERES_ITEM }));
      } else {
        setErro(t("erros.salvar"));
      }
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Cartao como="section">
      <TituloCartao>{t("titulo")}</TituloCartao>
      <p className="-mt-2 mb-4 text-[13px] font-semibold text-tinta-suave">{t("descricao")}</p>

      {erroCarregar && <Alerta>{t("erros.carregar")}</Alerta>}
      {carregando && <Esqueleto className="h-40" />}

      {itens && (
        <>
          {dados?.provisorio && (
            <p className="mb-4 rounded-campo border border-ouro-borda bg-ouro-tint px-3.5 py-2.5 text-[13px] font-semibold text-ouro-texto">
              {t("provisorio")}
            </p>
          )}

          <ul className="flex flex-col gap-2">
            {itens.map((item, indice) => (
              <li
                key={`${indice}-${item}`}
                className="flex items-center gap-3 rounded-[13px] border border-contorno bg-white px-4 py-2.5"
              >
                <ListChecks aria-hidden className="h-[18px] w-[18px] shrink-0 text-tinta-tenue" />
                <span className="flex-1 text-[14px] font-semibold text-tinta">{item}</span>
                <button
                  type="button"
                  onClick={() => remover(indice)}
                  aria-label={t("remover", { item })}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] text-tinta-suave hover:bg-vinho-tint hover:text-vinho"
                >
                  <X aria-hidden className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>

          <form onSubmit={adicionar} className="mt-3 flex flex-wrap items-end gap-3">
            <Campo
              rotulo={t("novoItem")}
              value={novo}
              onChange={(e) => setNovo(e.target.value)}
              placeholder={t("novoItemPlaceholder")}
              maxLength={MAXIMO_CARACTERES_ITEM}
              className="min-w-0 flex-1"
              classeContainer="bg-white"
            />
            <Botao type="submit" variante="contorno" disabled={!novo.trim()}>
              <Plus aria-hidden className="h-[18px] w-[18px]" />
              {t("adicionar")}
            </Botao>
          </form>

          {erro && <Alerta className="mt-4">{erro}</Alerta>}

          <div className="mt-5 flex justify-end">
            <Botao variante="primario" onClick={salvar} carregando={salvando}>
              {t("salvar")}
            </Botao>
          </div>
        </>
      )}
    </Cartao>
  );
}
