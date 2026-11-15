"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { useAuthStore } from "@/stores/auth.store";
import { isCoordenador } from "@/models/usuario";
import { FormularioChecklist } from "@/components/checklist/formulario-checklist";
import { MeusEnvios } from "@/components/checklist/meus-envios";
import { EnviosLaboratorio } from "@/components/checklist/envios-laboratorio";
import { Abas, idAba } from "@/components/ui/abas";
import { Esqueleto } from "@/components/ui/esqueleto";

type Visao = "preencher" | "envios";

/**
 * Tela do checklist de limpeza. Todos preenchem e veem os próprios envios; o
 * Coordenador tem uma segunda aba com os envios de todo o laboratório.
 */
export function PainelChecklist() {
  const t = useTranslations("checklist");
  const usuario = useAuthStore((s) => s.usuario);
  const [visao, setVisao] = useState<Visao>("preencher");

  if (!usuario) return <Esqueleto className="h-64 max-w-[760px]" />;

  const preencher = (
    <div className="flex flex-col gap-5">
      <FormularioChecklist usuario={usuario} />
      <MeusEnvios usuarioId={usuario.id} />
    </div>
  );

  if (!isCoordenador(usuario)) {
    return <div className="max-w-[760px]">{preencher}</div>;
  }

  return (
    <div className="flex max-w-[760px] flex-col gap-5">
      <Abas<Visao>
        rotulo={t("abas.rotulo")}
        ativa={visao}
        aoTrocar={setVisao}
        abas={[
          { chave: "preencher", rotulo: t("abas.preencher") },
          { chave: "envios", rotulo: t("abas.envios") },
        ]}
        className="sm:max-w-md"
      />
      <div role="tabpanel" aria-labelledby={idAba(visao)}>
        {visao === "preencher" ? preencher : <EnviosLaboratorio />}
      </div>
    </div>
  );
}
