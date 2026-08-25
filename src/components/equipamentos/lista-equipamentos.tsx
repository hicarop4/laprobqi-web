"use client";

import { useEffect, useState } from "react";
import { ExternalLink, Search, Wrench } from "lucide-react";

import { equipamentoService } from "@/services/equipamento.service";
import {
  ROTULOS_STATUS_EQUIPAMENTO,
  StatusEquipamento,
  type Equipamento,
} from "@/models/equipamento";
import { cn } from "@/lib/utils";

/**
 * CAMADA DE APRESENTAÇÃO — Client Component (diretiva "use client"),
 * responsável pela interação do usuário: busca por nome e exibição da lista
 * (RF-06). Acessa os dados exclusivamente pela camada de lógica de negócio
 * (equipamentoService), nunca pelo Firestore diretamente.
 */
export function ListaEquipamentos() {
  const [equipamentos, setEquipamentos] = useState<Equipamento[]>([]);
  const [busca, setBusca] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    setCarregando(true);
    equipamentoService
      .buscarPorNome(busca)
      .then((lista) => {
        if (ativo) {
          setEquipamentos(lista);
          setErro(null);
        }
      })
      .catch((e) => {
        if (ativo) setErro(e instanceof Error ? e.message : "Erro ao carregar equipamentos.");
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, [busca]);

  return (
    <div className="flex flex-col gap-5">
      <label className="flex h-[46px] w-full max-w-sm items-center gap-2.5 rounded-campo border-[1.5px] border-contorno-forte bg-areia-superficie px-3.5 focus-within:border-vinho">
        <Search aria-hidden className="h-[18px] w-[18px] shrink-0 text-tinta-tenue" />
        <span className="sr-only">Buscar equipamento por nome</span>
        <input
          type="search"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar por nome"
          className="w-full border-none bg-transparent text-[14.5px] text-tinta outline-none placeholder:text-tinta-suave"
        />
      </label>

      {carregando && (
        <ul aria-hidden className="grid gap-4 sm:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="h-[104px] animate-pulse rounded-cartao bg-contorno-suave" />
          ))}
        </ul>
      )}

      {erro && (
        <p
          role="alert"
          className="rounded-cartao border border-vinho/20 bg-vinho-tint px-4 py-3 text-sm font-semibold text-vinho-escuro"
        >
          {erro}
        </p>
      )}

      {!carregando && !erro && equipamentos.length === 0 && (
        <p className="rounded-cartao border border-contorno bg-areia-cartao px-4 py-8 text-center text-sm font-semibold text-tinta-suave">
          {busca
            ? `Nenhum equipamento encontrado para “${busca}”.`
            : "Nenhum equipamento cadastrado."}
        </p>
      )}

      {!carregando && !erro && equipamentos.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2">
          {equipamentos.map((eq) => (
            <li
              key={eq.id}
              className="flex flex-col rounded-cartao border border-contorno bg-white p-5 shadow-cartao"
            >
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
              {eq.linkPop && (
                <a
                  href={eq.linkPop}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex w-fit items-center gap-1.5 text-[12.5px] font-extrabold text-vinho hover:underline"
                >
                  <ExternalLink aria-hidden className="h-[14px] w-[14px]" />
                  Ver POP do equipamento
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Selo de status. Equipamento em manutenção mostra "Em Manutenção" e ignora o
 * status: manutenção o torna indisponível para reserva, seja qual for o estado
 * anterior (RF-10).
 */
function SeloStatus({ equipamento }: { equipamento: Equipamento }) {
  if (equipamento.emManutencao) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-ouro-borda bg-ouro-tint px-2 py-1 text-[10.5px] font-extrabold tracking-wide text-ouro-texto">
        <Wrench aria-hidden className="h-3 w-3" />
        EM MANUTENÇÃO
      </span>
    );
  }

  const cores: Record<StatusEquipamento, string> = {
    [StatusEquipamento.DISPONIVEL]: "border-positivo/25 bg-positivo/10 text-positivo",
    [StatusEquipamento.RESERVADO]: "border-ouro-borda bg-ouro-tint text-ouro-texto",
    [StatusEquipamento.EM_USO]: "border-vinho/20 bg-vinho-tint text-vinho",
  };

  return (
    <span
      className={cn(
        "shrink-0 rounded-lg border px-2 py-1 text-[10.5px] font-extrabold uppercase tracking-wide",
        cores[equipamento.status],
      )}
    >
      {ROTULOS_STATUS_EQUIPAMENTO[equipamento.status]}
    </span>
  );
}
