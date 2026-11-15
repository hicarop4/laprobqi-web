"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";

import { reservaService } from "@/services/reserva.service";
import { useTempoReal } from "@/hooks/use-tempo-real";
import { useAuthStore } from "@/stores/auth.store";
import { isCoordenador } from "@/models/usuario";
import type { StatusExibido } from "@/models/equipamento";
import { ListaEquipamentos } from "@/components/equipamentos/lista-equipamentos";
import { MinhasReservas } from "@/components/equipamentos/minhas-reservas";
import { DialogoReserva, type AlvoReserva } from "@/components/equipamentos/dialogo-reserva";
import { FormularioEquipamento } from "@/components/equipamentos/formulario-equipamento";
import { Abas, idAba } from "@/components/ui/abas";
import { Botao } from "@/components/ui/botao";

type Visao = "equipamentos" | "minhas";

/**
 * Módulo de equipamentos e reservas (RF-06 a RF-10): a lista com busca e
 * reserva, e as reservas do próprio usuário. As reservas ativas são escutadas
 * uma vez aqui e repassadas à lista e à janela de reserva.
 */
export function PainelEquipamentos({ filtroInicial }: { filtroInicial?: StatusExibido }) {
  const t = useTranslations("equipamentos");
  const usuario = useAuthStore((s) => s.usuario);
  const [visao, setVisao] = useState<Visao>("equipamentos");
  const [alvo, setAlvo] = useState<AlvoReserva | null>(null);
  const [cadastrando, setCadastrando] = useState(false);
  const { dados: reservas } = useTempoReal(reservaService.escutarAtivas, []);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Abas<Visao>
          rotulo={t("abas.rotulo")}
          ativa={visao}
          aoTrocar={setVisao}
          abas={[
            { chave: "equipamentos", rotulo: t("abas.equipamentos") },
            { chave: "minhas", rotulo: t("abas.minhas") },
          ]}
          className="w-full sm:w-auto sm:min-w-[360px]"
        />
        {isCoordenador(usuario) && (
          <Botao variante="primario" onClick={() => setCadastrando(true)}>
            <Plus aria-hidden className="h-[18px] w-[18px]" />
            {t("novo")}
          </Botao>
        )}
      </div>

      <div role="tabpanel" aria-labelledby={idAba(visao)}>
        {visao === "equipamentos" ? (
          <ListaEquipamentos
            filtroInicial={filtroInicial}
            reservas={reservas ?? []}
            aoReservar={(equipamento, periodo) => setAlvo({ modo: "nova", equipamento, periodo })}
          />
        ) : (
          <MinhasReservas aoAlterar={(reserva) => setAlvo({ modo: "alterar", reserva })} />
        )}
      </div>

      <DialogoReserva alvo={alvo} aoFechar={() => setAlvo(null)} reservasAtivas={reservas ?? []} />
      <FormularioEquipamento aberto={cadastrando} aoFechar={() => setCadastrando(false)} />
    </div>
  );
}
