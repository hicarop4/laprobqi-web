"use client";

import { useEffect, useRef } from "react";

import { usoService } from "@/services/uso.service";
import { reservaService } from "@/services/reserva.service";
import { useAuthStore } from "@/stores/auth.store";
import { estaAprovado } from "@/models/usuario";
import { proximaMudanca, type Reserva } from "@/models/reserva";

/**
 * Espera máxima entre duas conferências. É só uma rede de segurança: o normal
 * é conferir quando as reservas mudam ou quando chega o próximo início ou fim.
 * Também evita passar do limite do `setTimeout` (cerca de 24 dias).
 */
const ESPERA_MAXIMA_MS = 6 * 60 * 60 * 1000;

/** Folga depois do instante agendado, para a reserva já estar "em andamento". */
const FOLGA_MS = 1000;

/**
 * Inicia e encerra os usos das reservas do usuário conforme o relógio (RF-09).
 * Sem servidor próprio, é o navegador do dono da reserva que faz isso. Não
 * desenha nada.
 *
 * Confere ao abrir o sistema, quando as reservas do usuário mudam (escuta em
 * tempo real, a mesma de "Minhas reservas" — o SDK compartilha a consulta) e
 * no próximo instante em que alguma começa ou termina. Antes, conferia a cada
 * minuto, e cada conferência era uma consulta paga ao Firestore, mesmo sem
 * nenhuma reserva — por aba aberta.
 */
export function ReconciliadorUso() {
  const usuario = useAuthStore((s) => s.usuario);
  const ativo = Boolean(usuario && estaAprovado(usuario));
  const uid = usuario?.id;
  // O usuário mais recente, sem refazer a escuta a cada releitura do perfil.
  const usuarioAtual = useRef(usuario);
  usuarioAtual.current = usuario;

  useEffect(() => {
    if (!ativo || !uid) return;
    let vivo = true;
    let rodando = false;
    let pendente = false;
    let reservas: Reserva[] = [];
    let temporizador: ReturnType<typeof setTimeout> | undefined;

    function agendar() {
      clearTimeout(temporizador);
      const proxima = proximaMudanca(reservas);
      const espera = proxima ? proxima.getTime() - Date.now() + FOLGA_MS : ESPERA_MAXIMA_MS;
      temporizador = setTimeout(conferir, Math.min(Math.max(espera, FOLGA_MS), ESPERA_MAXIMA_MS));
    }

    async function conferir() {
      if (!vivo || !usuarioAtual.current) return;
      // Uma rodada por vez; um pedido no meio dela vira uma rodada logo depois.
      if (rodando) {
        pendente = true;
        return;
      }
      rodando = true;
      try {
        await usoService.reconciliar(usuarioAtual.current);
      } catch (e) {
        console.error("Falha ao conferir os usos das reservas:", e);
      } finally {
        rodando = false;
        if (vivo && pendente) {
          pendente = false;
          void conferir();
        } else if (vivo) {
          agendar();
        }
      }
    }

    const cancelarEscuta = reservaService.escutarMinhas(
      uid,
      (dados) => {
        reservas = dados;
        void conferir();
      },
      (erro) => {
        console.error("Falha ao escutar as reservas para conferir os usos:", erro);
        agendar();
      },
    );
    // Quem volta à aba depois de horas com o computador suspenso confere na hora.
    const aoVoltar = () => {
      if (document.visibilityState === "visible") void conferir();
    };
    document.addEventListener("visibilitychange", aoVoltar);

    return () => {
      vivo = false;
      clearTimeout(temporizador);
      cancelarEscuta();
      document.removeEventListener("visibilitychange", aoVoltar);
    };
  }, [ativo, uid]);

  return null;
}
