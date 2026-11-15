"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Check } from "lucide-react";

import { modulosService } from "@/services/modulos.service";
import { useTempoReal } from "@/hooks/use-tempo-real";
import { useAuthStore } from "@/stores/auth.store";
import { MODULOS } from "@/lib/modulos";
import { Botao } from "@/components/ui/botao";
import { Cartao, TituloCartao } from "@/components/ui/cartao";
import { Alerta } from "@/components/ui/alerta";
import { Esqueleto } from "@/components/ui/esqueleto";
import { notificar } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

/**
 * Escolha dos módulos ocultos, exclusiva do Coordenador: os marcados somem do
 * menu e do painel inicial de todos os membros, inclusive do próprio
 * Coordenador — esta tela continua sendo o lugar de trazê-los de volta.
 */
export function EditorModulos() {
  const t = useTranslations("configuracoes.modulos");
  const tModulos = useTranslations("modulos");
  const tComum = useTranslations("comum");
  const coordenador = useAuthStore((s) => s.usuario);
  const { dados, carregando, erro: erroCarregar } = useTempoReal(modulosService.escutarOcultos, []);

  // Rascunho local, como no checklist: só volta ao banco depois de salvar.
  const [ocultos, setOcultos] = useState<Set<string> | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (dados && ocultos === null) setOcultos(new Set(dados));
  }, [dados, ocultos]);

  function alternar(chave: string) {
    setOcultos((atual) => {
      const novo = new Set(atual);
      if (novo.has(chave)) novo.delete(chave);
      else novo.add(chave);
      return novo;
    });
  }

  async function salvar() {
    if (!ocultos || !coordenador) return;
    setErro(null);
    setSalvando(true);
    try {
      await modulosService.salvarOcultos([...ocultos], coordenador.id);
      notificar(t("salvo"));
    } catch {
      setErro(t("erros.salvar"));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Cartao como="section">
      <TituloCartao id="titulo-modulos">{t("titulo")}</TituloCartao>
      <p className="-mt-2 mb-4 text-[13px] font-semibold text-tinta-suave">{t("descricao")}</p>

      {erroCarregar && <Alerta>{t("erros.carregar")}</Alerta>}
      {carregando && <Esqueleto className="h-40" />}

      {ocultos && (
        <>
          <ul aria-labelledby="titulo-modulos" className="grid gap-2 sm:grid-cols-2">
            {MODULOS.map((modulo) => {
              const marcado = ocultos.has(modulo.chave);
              const Icone = modulo.icone;
              return (
                <li key={modulo.chave}>
                  <label
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-[13px] border-[1.5px] px-4 py-3 transition-colors",
                      marcado
                        ? "border-ouro bg-ouro-tint/50"
                        : "border-contorno bg-white hover:border-ouro-borda",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={marcado}
                      onChange={() => alternar(modulo.chave)}
                      className="peer sr-only"
                    />
                    <span
                      aria-hidden
                      className={cn(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 peer-focus-visible:ring-2 peer-focus-visible:ring-vinho/40",
                        marcado ? "border-ouro-escuro bg-ouro-escuro text-white" : "border-tinta-tenue bg-white",
                      )}
                    >
                      {marcado && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                    </span>
                    <Icone aria-hidden className="h-[18px] w-[18px] shrink-0 text-tinta-media" />
                    <span className="flex-1 text-[14px] font-semibold text-tinta">
                      {tModulos(`${modulo.chave}.titulo`)}
                    </span>
                    {!modulo.disponivel && (
                      <span className="rounded-md bg-contorno px-1.5 py-0.5 text-[9.5px] font-extrabold tracking-wide text-tinta-fraca">
                        {tComum("emBreve")}
                      </span>
                    )}
                  </label>
                </li>
              );
            })}
          </ul>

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
