"use client";

import { useEffect, useId, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Check, UserCheck, X } from "lucide-react";

import {
  MotivoObrigatorioError,
  solicitacaoService,
  type ResultadoAprovacao,
} from "@/services/solicitacao.service";
import { useTempoReal } from "@/hooks/use-tempo-real";
import { useAuthStore } from "@/stores/auth.store";
import type { SolicitacaoCoordenador } from "@/models/solicitacao";
import { Avatar } from "@/components/layout/selo-perfil";
import { DialogoConfirmacao } from "@/components/ui/dialogo-confirmacao";
import { Botao } from "@/components/ui/botao";
import { Cartao } from "@/components/ui/cartao";
import { Alerta } from "@/components/ui/alerta";
import { Esqueleto } from "@/components/ui/esqueleto";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { notificar } from "@/components/ui/toast";

type Decisao = { tipo: "aprovar" | "rejeitar"; solicitacao: SolicitacaoCoordenador };

const AVISO_APROVACAO: Record<ResultadoAprovacao, string> = {
  promovido: "aprovar.promovido",
  "ja-coordenador": "aprovar.jaCoordenador",
  cadastrado: "aprovar.cadastrado",
  "cadastrado-sem-email": "aprovar.cadastradoSemEmail",
  "sem-conta": "aprovar.semConta",
};

/**
 * CAMADA DE APRESENTAÇÃO — solicitações de perfil Coordenador pendentes
 * (RF-15; caso de uso Aprovar cadastro de usuário). Aprovar pede confirmação;
 * rejeitar pede o motivo, e só conclui com ele (fluxo 4a).
 */
export function ListaSolicitacoes() {
  const t = useTranslations("aprovacoes");
  const formatar = useFormatter();
  const usuario = useAuthStore((s) => s.usuario);
  const idMotivo = useId();
  const [decisao, setDecisao] = useState<Decisao | null>(null);
  const [motivo, setMotivo] = useState("");
  const { dados, carregando, erro } = useTempoReal(solicitacaoService.escutarPendentes, []);
  const pendentes = dados ?? [];

  useEffect(() => {
    if (decisao) setMotivo("");
  }, [decisao]);

  async function confirmar(): Promise<string | void> {
    if (!decisao || !usuario) return;
    const decisor = { id: usuario.id, nome: usuario.nome };
    try {
      if (decisao.tipo === "aprovar") {
        const resultado = await solicitacaoService.aprovar(decisao.solicitacao, decisor);
        notificar(
          t(AVISO_APROVACAO[resultado], {
            nome: decisao.solicitacao.nome || decisao.solicitacao.email,
            email: decisao.solicitacao.email,
          }),
        );
      } else {
        await solicitacaoService.rejeitar(decisao.solicitacao, decisor, motivo);
        notificar(t("rejeitar.rejeitada"));
      }
    } catch (falha) {
      if (falha instanceof MotivoObrigatorioError) return t("rejeitar.motivoObrigatorio");
      return t("erroDecidir");
    }
  }

  const rejeitando = decisao?.tipo === "rejeitar";

  return (
    <div className="flex flex-col gap-4">
      {erro && <Alerta>{t("erroCarregar")}</Alerta>}
      {carregando && <Esqueleto className="h-32" />}

      {!carregando && !erro && pendentes.length === 0 && (
        <EstadoVazio icone={UserCheck} titulo={t("vazio")} />
      )}

      {!carregando && !erro && pendentes.length > 0 && (
        <ul className="flex flex-col gap-3">
          {pendentes.map((s) => (
            <Cartao
              key={s.id}
              como="li"
              tom="branco"
              className="flex flex-wrap items-center gap-4 py-4"
            >
              <Avatar nome={s.nome || s.email} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14.5px] font-extrabold text-tinta">{s.nome || "—"}</p>
                <p className="truncate text-[12.5px] font-semibold text-tinta-suave">{s.email}</p>
                {s.dataSolicitacao && (
                  <p className="text-[12px] font-semibold text-tinta-fraca">
                    {t("solicitadaEm", {
                      quando: formatar.dateTime(s.dataSolicitacao, {
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric",
                      }),
                    })}
                  </p>
                )}
              </div>
              <div className="flex gap-2">
                <Botao
                  variante="contorno"
                  tamanho="sm"
                  onClick={() => setDecisao({ tipo: "rejeitar", solicitacao: s })}
                >
                  <X aria-hidden className="h-4 w-4" />
                  {t("rejeitar.botao")}
                </Botao>
                <Botao
                  variante="primario"
                  tamanho="sm"
                  onClick={() => setDecisao({ tipo: "aprovar", solicitacao: s })}
                >
                  <Check aria-hidden className="h-4 w-4" />
                  {t("aprovar.botao")}
                </Botao>
              </div>
            </Cartao>
          ))}
        </ul>
      )}

      <DialogoConfirmacao
        aberto={decisao !== null}
        aoFechar={() => setDecisao(null)}
        titulo={rejeitando ? t("rejeitar.titulo") : t("aprovar.titulo")}
        descricao={
          decisao
            ? t(rejeitando ? "rejeitar.descricao" : "aprovar.descricao", {
                nome: decisao.solicitacao.nome || decisao.solicitacao.email,
                email: decisao.solicitacao.email,
              })
            : undefined
        }
        rotuloConfirmar={rejeitando ? t("rejeitar.confirmar") : t("aprovar.confirmar")}
        rotuloCancelar={t("cancelar")}
        perigo={rejeitando}
        aoConfirmar={confirmar}
      >
        {rejeitando && (
          <div className="flex flex-col">
            <label
              htmlFor={idMotivo}
              className="mb-1.5 text-[12.5px] font-bold tracking-wide text-tinta-media"
            >
              {t("rejeitar.motivo")}
            </label>
            <textarea
              id={idMotivo}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder={t("rejeitar.motivoPlaceholder")}
              rows={3}
              autoFocus
              className="resize-y rounded-campo border-[1.5px] border-contorno-forte bg-white px-3.5 py-3 text-[14.5px] text-tinta outline-none transition-colors placeholder:text-tinta-suave focus:border-vinho"
            />
          </div>
        )}
      </DialogoConfirmacao>
    </div>
  );
}
