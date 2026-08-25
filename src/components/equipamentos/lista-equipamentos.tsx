"use client";

import { useEffect, useState } from "react";
import { equipamentoService } from "@/services/equipamento.service";
import { ROTULOS_STATUS_EQUIPAMENTO, type Equipamento } from "@/models/equipamento";

/**
 * CAMADA DE APRESENTAÇÃO — Client Component (diretiva "use client"),
 * responsável pela interação do usuário: busca por nome e exibição da lista.
 * Acessa os dados exclusivamente pela camada de lógica de negócio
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
        if (ativo) setEquipamentos(lista);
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
    <div className="flex flex-col gap-4">
      <input
        type="search"
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
        placeholder="Buscar por nome"
        className="w-full max-w-sm rounded-md border border-gray-300 px-3 py-2"
      />

      {carregando && <p className="text-gray-500">Carregando...</p>}
      {erro && <p className="text-red-600">{erro}</p>}
      {!carregando && !erro && equipamentos.length === 0 && (
        <p className="text-gray-500">Nenhum equipamento encontrado.</p>
      )}

      <ul className="grid gap-3 sm:grid-cols-2">
        {equipamentos.map((eq) => (
          <li key={eq.id} className="rounded-lg border bg-white p-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">{eq.nome}</h3>
              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700">
                {eq.emManutencao ? "Em Manutenção" : ROTULOS_STATUS_EQUIPAMENTO[eq.status]}
              </span>
            </div>
            {eq.descricao && <p className="mt-1 text-sm text-gray-600">{eq.descricao}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
