"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Send } from "lucide-react";

import { ChecklistIncompletoError, checklistService } from "@/services/checklist.service";
import { useTempoReal } from "@/hooks/use-tempo-real";
import type { Usuario } from "@/models/usuario";
import { CHECKLIST_PADRAO } from "@/models/checklist";
import { Botao } from "@/components/ui/botao";
import { Cartao, TituloCartao } from "@/components/ui/cartao";
import { Alerta } from "@/components/ui/alerta";
import { Esqueleto } from "@/components/ui/esqueleto";
import { notificar } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

/**
 * Preenchimento do checklist de limpeza. O envio só é liberado com todos os
 * itens marcados, e o service confere de novo contra a lista em vigor.
 */
export function FormularioChecklist({ usuario }: { usuario: Usuario }) {
  const t = useTranslations("checklist");
  // A lista provisória é texto do sistema e sai no idioma da tela; os itens
  // que o Coordenador escreve são do laboratório e aparecem como ele gravou.
  // O envio guarda sempre o texto original, que é o que o service confere.
  const padraoTraduzido = t.raw("padrao") as string[];
  const rotulo = (item: string) => {
    const i = CHECKLIST_PADRAO.indexOf(item);
    return i >= 0 ? (padraoTraduzido[i] ?? item) : item;
  };
  const { dados, carregando, erro: erroCarregar } = useTempoReal(checklistService.escutar, []);
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const itens = dados?.itens ?? [];
  const feitos = itens.filter((i) => marcados.has(i)).length;
  const completo = itens.length > 0 && feitos === itens.length;

  function alternar(item: string) {
    setMarcados((atual) => {
      const novo = new Set(atual);
      if (novo.has(item)) novo.delete(item);
      else novo.add(item);
      return novo;
    });
  }

  async function enviar() {
    setErro(null);
    setEnviando(true);
    try {
      await checklistService.enviar(
        usuario,
        itens.map((item) => ({ item, feito: marcados.has(item) })),
      );
      // Cada envio é uma declaração nova: a lista volta desmarcada.
      setMarcados(new Set());
      notificar(t("formulario.enviado"));
    } catch (e) {
      setErro(e instanceof ChecklistIncompletoError ? t("erros.incompleto") : t("erros.enviar"));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Cartao como="section" tom="branco" className="p-6">
      <TituloCartao>{t("formulario.titulo")}</TituloCartao>
      <p className="-mt-2 mb-4 text-[13px] font-semibold text-tinta-suave">
        {t("formulario.instrucao")}
      </p>

      {carregando && <Esqueleto className="h-48" />}
      {erroCarregar && <Alerta>{t("erros.carregar")}</Alerta>}

      {!carregando && !erroCarregar && (
        <>
          <ul className="flex flex-col gap-2">
            {itens.map((item) => {
              const marcado = marcados.has(item);
              return (
                <li key={item}>
                  <label
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-[13px] border-[1.5px] px-4 py-3 transition-colors",
                      marcado
                        ? "border-positivo/40 bg-positivo/5"
                        : "border-contorno-forte bg-white hover:border-ouro-borda",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={marcado}
                      onChange={() => alternar(item)}
                      disabled={enviando}
                      className="h-5 w-5 shrink-0 accent-positivo"
                    />
                    <span className="text-[14px] font-semibold text-tinta">{rotulo(item)}</span>
                  </label>
                </li>
              );
            })}
          </ul>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p
              aria-live="polite"
              className={cn(
                "flex items-center gap-1.5 text-[12.5px] font-bold",
                completo ? "text-positivo" : "text-tinta-fraca",
              )}
            >
              {completo && <Check aria-hidden className="h-4 w-4" />}
              {t("formulario.progresso", { feitos, total: itens.length })}
            </p>
            <Botao
              variante="ouro"
              tamanho="lg"
              onClick={enviar}
              disabled={!completo}
              carregando={enviando}
              className="w-full sm:w-auto"
            >
              {!enviando && <Send aria-hidden className="h-[18px] w-[18px]" />}
              {t("formulario.enviar")}
            </Botao>
          </div>
        </>
      )}

      {erro && <Alerta className="mt-4">{erro}</Alerta>}
    </Cartao>
  );
}
