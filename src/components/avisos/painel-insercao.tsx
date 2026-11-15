"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { urlMarkdownSegura } from "@/lib/url-segura";
import { Botao } from "@/components/ui/botao";

export interface DadosInsercao {
  rotulo: string;
  url: string;
}

const CLASSE_CAMPO =
  "h-10 w-full rounded-[10px] border-[1.5px] border-contorno-forte bg-white px-3 text-[14px] text-tinta outline-none placeholder:text-tinta-suave focus:border-vinho";

/**
 * Mini-popup da barra de formatação para inserir link ou imagem: pede o
 * texto (ou a legenda) e o endereço. Campo vazio fica com o padrão, que é o
 * que aparece como exemplo no campo. Fica dentro da janela do aviso, então
 * clicar nele não fecha a janela; Esc fecha só o mini-popup.
 */
export function PainelInsercao({
  tipo,
  rotuloInicial,
  exigirUrl,
  aoInserir,
  aoCancelar,
}: {
  tipo: "link" | "imagem";
  rotuloInicial: string;
  /** No modo visual não há como mostrar imagem ou link sem endereço. */
  exigirUrl: boolean;
  aoInserir: (dados: DadosInsercao) => void;
  aoCancelar: () => void;
}) {
  const t = useTranslations("avisos.insercao");
  const tExemplos = useTranslations("avisos.barra.exemplos");
  const idRotulo = useId();
  const idUrl = useId();
  const primeiro = useRef<HTMLInputElement>(null);
  const [rotulo, setRotulo] = useState(rotuloInicial);
  const [url, setUrl] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => primeiro.current?.focus(), []);

  function inserir() {
    const endereco = url.trim();
    if (endereco && !urlMarkdownSegura(endereco, tipo)) {
      setErro(tipo === "imagem" ? t("erroImagem") : t("erroLink"));
      return;
    }
    aoInserir({ rotulo: rotulo.trim(), url: endereco });
  }

  return (
    <div
      role="group"
      aria-label={t(`titulo.${tipo}`)}
      // Enter insere e Esc cancela sem enviar o formulário nem fechar a janela do aviso.
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          aoCancelar();
        } else if (e.key === "Enter") {
          e.preventDefault();
          inserir();
        }
      }}
      className="absolute left-2 right-2 top-12 z-10 flex flex-col gap-3 rounded-campo border border-contorno-forte bg-white p-4 shadow-painel sm:left-auto sm:w-[360px]"
    >
      <p className="text-[13.5px] font-extrabold text-tinta">{t(`titulo.${tipo}`)}</p>
      <div className="flex flex-col gap-1">
        <label htmlFor={idRotulo} className="text-[12px] font-bold text-tinta-media">
          {t(`rotulo.${tipo}`)}
        </label>
        <input
          ref={primeiro}
          id={idRotulo}
          value={rotulo}
          onChange={(e) => setRotulo(e.target.value)}
          placeholder={tipo === "imagem" ? tExemplos("imagem") : tExemplos("link")}
          className={CLASSE_CAMPO}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={idUrl} className="text-[12px] font-bold text-tinta-media">
          {t("endereco")}
        </label>
        <input
          id={idUrl}
          type="url"
          inputMode="url"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            setErro(null);
          }}
          placeholder="https://"
          className={CLASSE_CAMPO}
        />
        {erro && <p className="text-[12px] font-bold text-negativo">{erro}</p>}
      </div>
      <div className="flex justify-end gap-2">
        <Botao variante="contorno" onClick={aoCancelar} className="h-9 rounded-[10px] px-3 text-[13px]">
          {t("cancelar")}
        </Botao>
        <Botao
          variante="primario"
          onClick={inserir}
          disabled={exigirUrl && !url.trim()}
          className="h-9 rounded-[10px] px-3 text-[13px]"
        >
          {t("inserir")}
        </Botao>
      </div>
    </div>
  );
}
