"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ExternalLink, Search, Wrench } from "lucide-react";

import { equipamentoService } from "@/services/equipamento.service";
import { useTempoReal } from "@/hooks/use-tempo-real";
import { StatusEquipamento, filtrarPorNome, type Equipamento } from "@/models/equipamento";
import { Campo } from "@/components/ui/campo";
import { Cartao } from "@/components/ui/cartao";
import { Selo, type SeloProps } from "@/components/ui/selo";
import { Alerta } from "@/components/ui/alerta";
import { Esqueleto } from "@/components/ui/esqueleto";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { urlExternaSegura } from "@/lib/url-segura";

/**
 * CAMADA DE APRESENTAÇÃO — Client Component (diretiva "use client"),
 * responsável pela interação do usuário: busca por nome e exibição da lista
 * (RF-06). Acessa os dados exclusivamente pela camada de lógica de negócio
 * (equipamentoService), nunca pelo Firestore diretamente.
 *
 * A lista é uma assinatura em tempo real (RNF-06); a busca filtra em memória o
 * que já chegou, sem nova consulta ao banco a cada tecla.
 */
export function ListaEquipamentos() {
  const t = useTranslations("equipamentos");
  const [busca, setBusca] = useState("");
  const { dados, carregando, erro } = useTempoReal(equipamentoService.escutar, []);
  const equipamentos = useMemo(() => filtrarPorNome(dados ?? [], busca), [dados, busca]);

  return (
    <div className="flex flex-col gap-5">
      <Campo
        type="search"
        rotulo={t("buscarRotulo")}
        rotuloOculto
        icone={Search}
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
        placeholder={t("buscar")}
        className="w-full max-w-sm"
        classeContainer="h-[46px]"
      />

      {carregando && (
        <ul aria-hidden className="grid gap-4 sm:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <li key={i}>
              <Esqueleto className="h-[104px]" />
            </li>
          ))}
        </ul>
      )}

      {erro && <Alerta>{erro.message || t("erroCarregar")}</Alerta>}

      {!carregando && !erro && equipamentos.length === 0 && (
        <EstadoVazio titulo={busca ? t("vazioBusca", { termo: busca }) : t("vazio")} />
      )}

      {!carregando && !erro && equipamentos.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2">
          {equipamentos.map((eq) => {
            const pop = urlExternaSegura(eq.linkPop);
            return (
              <Cartao key={eq.id} como="li" tom="branco" className="flex flex-col">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-[15px] font-extrabold leading-snug text-tinta">{eq.nome}</h3>
                  <SeloStatus equipamento={eq} />
                </div>

                {eq.descricao && (
                  <p className="mt-2 text-[12.5px] font-semibold leading-relaxed text-tinta-suave">
                    {eq.descricao}
                  </p>
                )}

                {/* RF-10 — link do POP específico do equipamento. */}
                {pop && (
                  <a
                    href={pop}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex w-fit items-center gap-1.5 text-[12.5px] font-extrabold text-vinho hover:underline"
                  >
                    <ExternalLink aria-hidden className="h-[14px] w-[14px]" />
                    {t("verPop")}
                  </a>
                )}
              </Cartao>
            );
          })}
        </ul>
      )}
    </div>
  );
}

const TOM_STATUS: Record<StatusEquipamento, SeloProps["tom"]> = {
  [StatusEquipamento.DISPONIVEL]: "positivo",
  [StatusEquipamento.RESERVADO]: "ouro",
  [StatusEquipamento.EM_USO]: "vinho",
};

/**
 * Selo de status. Equipamento em manutenção mostra "Em Manutenção" e ignora o
 * status: manutenção o torna indisponível para reserva, seja qual for o estado
 * anterior (RF-10).
 */
function SeloStatus({ equipamento }: { equipamento: Equipamento }) {
  const t = useTranslations("equipamentos");

  if (equipamento.emManutencao) {
    return (
      <Selo tom="ouro">
        <Wrench aria-hidden className="h-3 w-3" />
        {t("emManutencao")}
      </Selo>
    );
  }

  return <Selo tom={TOM_STATUS[equipamento.status]}>{t(`status.${equipamento.status}`)}</Selo>;
}
