"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { TabelaEstoque } from "@/components/gestao/tabela-estoque";
import { TabelaEquipamentos } from "@/components/gestao/tabela-equipamentos";
import { ReservasGestao } from "@/components/gestao/reservas-gestao";
import { Abas, idAba } from "@/components/ui/abas";

type Visao = "estoque" | "equipamentos" | "reservas";

/**
 * Área de Gestão do Coordenador: uma aba para cada cadastro que ele mantém.
 * As tabelas editam no lugar, sem abrir uma janela por item, e as de estoque
 * e equipamentos importam planilhas CSV.
 */
export function PainelGestao() {
  const t = useTranslations("gestao");
  const [visao, setVisao] = useState<Visao>("estoque");

  return (
    <div className="flex flex-col gap-5">
      <Abas<Visao>
        rotulo={t("abas.rotulo")}
        ativa={visao}
        aoTrocar={setVisao}
        abas={[
          { chave: "estoque", rotulo: t("abas.estoque") },
          { chave: "equipamentos", rotulo: t("abas.equipamentos") },
          { chave: "reservas", rotulo: t("abas.reservas") },
        ]}
        className="w-full sm:w-auto sm:min-w-[420px] sm:self-start"
      />
      <div role="tabpanel" aria-labelledby={idAba(visao)}>
        {visao === "estoque" && <TabelaEstoque />}
        {visao === "equipamentos" && <TabelaEquipamentos />}
        {visao === "reservas" && <ReservasGestao />}
      </div>
    </div>
  );
}
