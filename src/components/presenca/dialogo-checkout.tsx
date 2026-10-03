"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Check } from "lucide-react";

import {
  ChecklistIncompletoError,
  NenhumCheckInAtivoError,
  presencaService,
} from "@/services/presenca.service";
import { checklistService } from "@/services/checklist.service";
import { useTempoReal } from "@/hooks/use-tempo-real";
import { Dialogo } from "@/components/ui/dialogo";
import { Botao } from "@/components/ui/botao";
import { Alerta } from "@/components/ui/alerta";
import { Esqueleto } from "@/components/ui/esqueleto";
import { notificar } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

/**
 * Check-out com o checklist de limpeza obrigatório (caso de uso Registrar
 * presença, passos 3 e 4). O botão de confirmar só é liberado com todos os
 * itens marcados; o service confere de novo contra a lista em vigor.
 */
export function DialogoCheckout({
  aberto,
  aoFechar,
  usuarioId,
}: {
  aberto: boolean;
  aoFechar: () => void;
  usuarioId: string;
}) {
  const t = useTranslations("presenca");
  const { dados: checklist, carregando, erro: erroChecklist } = useTempoReal(
    checklistService.escutar,
    [],
  );
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Cada abertura começa com tudo desmarcado: o checklist é uma confirmação
  // daquele check-out, não uma preferência guardada.
  useEffect(() => {
    if (aberto) {
      setMarcados(new Set());
      setErro(null);
    }
  }, [aberto]);

  const itens = checklist?.itens ?? [];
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

  function fechar() {
    if (!enviando) aoFechar();
  }

  async function confirmar() {
    setErro(null);
    setEnviando(true);
    try {
      await presencaService.fazerCheckOut(
        usuarioId,
        itens.map((item) => ({ item, feito: marcados.has(item) })),
      );
      notificar(t("checkOutFeito"));
      aoFechar();
    } catch (e) {
      if (e instanceof ChecklistIncompletoError) setErro(t("erros.checklistIncompleto"));
      else if (e instanceof NenhumCheckInAtivoError) setErro(t("erros.nenhumAtivo"));
      else setErro(t("erros.inesperado"));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialogo
      aberto={aberto}
      aoFechar={fechar}
      titulo={t("checklist.titulo")}
      descricao={t("checklist.descricao")}
      rodape={
        <>
          <Botao variante="contorno" onClick={fechar} disabled={enviando}>
            {t("checklist.cancelar")}
          </Botao>
          <Botao variante="ouro" onClick={confirmar} disabled={!completo} carregando={enviando}>
            {t("checklist.confirmar")}
          </Botao>
        </>
      }
    >
      {carregando && <Esqueleto className="h-40" />}
      {erroChecklist && <Alerta>{t("erros.inesperado")}</Alerta>}

      {!carregando && !erroChecklist && (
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
                    <span className="text-[14px] font-semibold text-tinta">{item}</span>
                  </label>
                </li>
              );
            })}
          </ul>
          <p
            className={cn(
              "mt-3 flex items-center gap-1.5 text-[12.5px] font-bold",
              completo ? "text-positivo" : "text-tinta-fraca",
            )}
          >
            {completo && <Check aria-hidden className="h-4 w-4" />}
            {t("checklist.progresso", { feitos, total: itens.length })}
          </p>
        </>
      )}

      {erro && <Alerta className="mt-4">{erro}</Alerta>}
    </Dialogo>
  );
}
