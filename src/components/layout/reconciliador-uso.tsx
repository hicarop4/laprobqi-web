"use client";

import { useEffect } from "react";

import { usoService } from "@/services/uso.service";
import { useAuthStore } from "@/stores/auth.store";
import { estaAprovado } from "@/models/usuario";

/** De quanto em quanto tempo o horário das reservas é conferido. */
const INTERVALO_MS = 60 * 1000;

/**
 * Inicia e encerra os usos das reservas do usuário conforme o relógio (RF-09).
 * Sem servidor próprio, é o navegador do dono da reserva que faz isso: ao
 * abrir o sistema e, depois, a cada minuto enquanto ele está aberto. Não
 * desenha nada.
 */
export function ReconciliadorUso() {
  const usuario = useAuthStore((s) => s.usuario);

  useEffect(() => {
    if (!usuario || !estaAprovado(usuario)) return;
    let ativo = true;
    let rodando = false;

    async function conferir() {
      // Uma rodada por vez: se a anterior ainda não terminou (rede lenta), pula.
      if (!ativo || rodando || !usuario) return;
      rodando = true;
      try {
        await usoService.reconciliar(usuario);
      } catch (e) {
        console.error("Falha ao conferir os usos das reservas:", e);
      } finally {
        rodando = false;
      }
    }

    void conferir();
    const intervalo = setInterval(conferir, INTERVALO_MS);
    return () => {
      ativo = false;
      clearInterval(intervalo);
    };
  }, [usuario]);

  return null;
}
