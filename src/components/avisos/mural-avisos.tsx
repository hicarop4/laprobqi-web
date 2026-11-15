"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Megaphone, Plus } from "lucide-react";

import { avisoService } from "@/services/aviso.service";
import { useTempoReal } from "@/hooks/use-tempo-real";
import { useAuthStore } from "@/stores/auth.store";
import { isCoordenador } from "@/models/usuario";
import type { Aviso } from "@/models/aviso";
import { CartaoAviso } from "@/components/avisos/cartao-aviso";
import { FormularioAviso } from "@/components/avisos/formulario-aviso";
import { DialogoConfirmacao } from "@/components/ui/dialogo-confirmacao";
import { Botao } from "@/components/ui/botao";
import { Alerta } from "@/components/ui/alerta";
import { Esqueleto } from "@/components/ui/esqueleto";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { notificar } from "@/components/ui/toast";

/**
 * CAMADA DE APRESENTAÇÃO — mural de avisos: o Coordenador publica, e todos
 * leem, curtem e comentam. Em tempo real (RNF-05): um aviso novo aparece sem
 * recarregar.
 */
export function MuralAvisos() {
  const t = useTranslations("avisos");
  const usuario = useAuthStore((s) => s.usuario);
  const coordenador = isCoordenador(usuario);
  const { dados, carregando, erro } = useTempoReal(avisoService.escutar, []);
  // `null`: fechado; `{}`: novo; `{ aviso }`: editando.
  const [formulario, setFormulario] = useState<{ aviso?: Aviso } | null>(null);
  const [excluindo, setExcluindo] = useState<Aviso | null>(null);

  return (
    <div className="flex flex-col gap-5">
      {coordenador && (
        <Botao variante="primario" onClick={() => setFormulario({})} className="w-fit">
          <Plus aria-hidden className="h-[18px] w-[18px]" />
          {t("novo")}
        </Botao>
      )}

      {erro && <Alerta>{t("erros.carregar")}</Alerta>}
      {carregando && <Esqueleto className="h-48" />}

      {dados && dados.length === 0 && (
        <EstadoVazio
          icone={Megaphone}
          titulo={t("vazio")}
          descricao={coordenador ? t("vazioCoordenador") : undefined}
        />
      )}

      {dados && dados.length > 0 && (
        <div className="flex flex-col gap-4">
          {dados.map((aviso) => (
            <CartaoAviso
              key={aviso.id}
              aviso={aviso}
              aoEditar={() => setFormulario({ aviso })}
              aoExcluir={() => setExcluindo(aviso)}
            />
          ))}
        </div>
      )}

      {coordenador && (
        <>
          <FormularioAviso
            aberto={formulario !== null}
            aoFechar={() => setFormulario(null)}
            aviso={formulario?.aviso}
          />
          <DialogoConfirmacao
            aberto={excluindo !== null}
            aoFechar={() => setExcluindo(null)}
            titulo={t("excluirConfirmar.titulo")}
            descricao={t("excluirConfirmar.descricao", { titulo: excluindo?.titulo ?? "" })}
            rotuloConfirmar={t("excluir")}
            rotuloCancelar={t("cancelar")}
            perigo
            aoConfirmar={async () => {
              try {
                await avisoService.excluir(usuario!, excluindo!.id);
                notificar(t("excluido"));
              } catch {
                return t("erros.excluir");
              }
            }}
          />
        </>
      )}
    </div>
  );
}
