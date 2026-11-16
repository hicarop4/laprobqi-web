"use client";

import { useMemo, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { CalendarDays, ClipboardCheck } from "lucide-react";

import { checklistService } from "@/services/checklist.service";
import { usuarioService } from "@/services/usuario.service";
import { useTempoReal } from "@/hooks/use-tempo-real";
import { MAXIMO_DIAS_CONSULTA, type EnvioChecklist } from "@/models/checklist";
import type { Usuario } from "@/models/usuario";
import { dataNoLaboratorio, limitesDoPeriodo, somarDias } from "@/models/fuso-laboratorio";
import { Avatar } from "@/components/layout/selo-perfil";
import { Campo } from "@/components/ui/campo";
import { Cartao } from "@/components/ui/cartao";
import { Selo } from "@/components/ui/selo";
import { Alerta } from "@/components/ui/alerta";
import { Esqueleto } from "@/components/ui/esqueleto";
import { EstadoVazio } from "@/components/ui/estado-vazio";

/** Período aberto por padrão: a última semana, incluindo hoje. */
const DIAS_PADRAO = 7;

/**
 * Envios de checklist de todo o laboratório, filtrados por período — visão
 * exclusiva do Coordenador. As datas são dias do laboratório (Brasília).
 *
 * O nome exibido vem do perfil, buscado pelo `usuarioId` — que as regras
 * garantem ser o do autor —, e não do nome gravado no envio, que quem envia
 * controla. Pelo mesmo motivo a contagem considera só os itens marcados.
 */
export function EnviosLaboratorio() {
  const t = useTranslations("checklist");
  const formatar = useFormatter();
  const hoje = dataNoLaboratorio(new Date());
  const [inicio, setInicio] = useState(() => somarDias(hoje, -(DIAS_PADRAO - 1)));
  const [fim, setFim] = useState(hoje);

  // Período inválido não chega a consultar o banco: mostra o aviso e espera.
  const valido = useMemo(
    () => limitesDoPeriodo(inicio, fim, MAXIMO_DIAS_CONSULTA) !== null,
    [inicio, fim],
  );
  const { dados, carregando: carregandoEnvios, erro } = useTempoReal<EnvioChecklist[]>(
    (aoReceber, aoFalhar) => {
      if (!valido) {
        aoReceber([]);
        return () => {};
      }
      return checklistService.escutarEnviosDoPeriodo(inicio, fim, aoReceber, aoFalhar);
    },
    [inicio, fim, valido],
  );
  const envios = dados ?? [];

  const { dados: membros, erro: erroMembros } = useTempoReal(usuarioService.escutar, []);
  // Espera os perfis também: o nome exibido é o do perfil, e sem ele a lista
  // mostraria o nome gravado no envio e trocaria em seguida.
  const carregando = carregandoEnvios || (membros === undefined && !erroMembros);
  const perfis = useMemo(
    () => new Map<string, Usuario>((membros ?? []).map((m) => [m.id, m])),
    [membros],
  );

  return (
    <div className="flex flex-col gap-4">
      <Cartao className="flex flex-wrap items-end gap-4 p-5">
        <Campo
          type="date"
          rotulo={t("laboratorio.de")}
          icone={CalendarDays}
          value={inicio}
          max={fim}
          onChange={(e) => setInicio(e.target.value)}
          classeContainer="bg-white"
        />
        <Campo
          type="date"
          rotulo={t("laboratorio.ate")}
          icone={CalendarDays}
          value={fim}
          min={inicio}
          max={hoje}
          onChange={(e) => setFim(e.target.value)}
          classeContainer="bg-white"
        />
        {valido && !carregando && !erro && (
          <p className="pb-3 text-[13px] font-bold text-tinta-fraca">
            {t("laboratorio.total", { n: envios.length })}
          </p>
        )}
      </Cartao>

      {!valido && <Alerta>{t("erros.periodoInvalido", { maximo: MAXIMO_DIAS_CONSULTA })}</Alerta>}
      {erro && <Alerta>{t("erros.carregarEnvios")}</Alerta>}
      {valido && carregando && <Esqueleto className="h-48" />}

      {valido && !carregando && !erro && envios.length === 0 && (
        <EstadoVazio icone={ClipboardCheck} titulo={t("laboratorio.vazio")} />
      )}

      {valido && !carregando && !erro && envios.length > 0 && (
        <ul className="flex flex-col gap-3">
          {envios.map((envio) => {
            // Perfil apagado ou ainda carregando: cai para o que foi gravado.
            const nome =
              perfis.get(envio.usuarioId)?.nome || envio.usuarioNome || envio.usuarioEmail;
            const feitos = envio.itens.filter((i) => i.feito).length;
            const completo = feitos > 0 && feitos === envio.itens.length;
            return (
              <Cartao
                key={envio.id}
                como="li"
                tom="branco"
                className="flex flex-wrap items-center gap-4 py-4"
              >
                <Avatar nome={nome} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14.5px] font-extrabold text-tinta">{nome}</p>
                  <p className="text-[12.5px] font-semibold capitalize text-tinta-suave">
                    {envio.enviadoEm
                      ? formatar.dateTime(envio.enviadoEm, {
                          weekday: "short",
                          day: "2-digit",
                          month: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "—"}
                  </p>
                </div>
                {completo ? (
                  <Selo tom="positivo">{t("laboratorio.itens", { n: feitos })}</Selo>
                ) : (
                  <Selo tom="ouro">
                    {t("laboratorio.parcial", { feitos, total: envio.itens.length })}
                  </Selo>
                )}
              </Cartao>
            );
          })}
        </ul>
      )}
    </div>
  );
}
