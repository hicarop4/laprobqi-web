"use client";

import { useEffect, useState } from "react";

/**
 * O instante atual, renovado a cada virada de minuto e quando a pessoa volta
 * à aba. Telas que dependem do relógio — "Em uso", "Reservado", reserva "em
 * andamento", o prazo de 2 h para alterar, o "hoje" do painel — usam este
 * valor em vez de `new Date()` direto. Sem ele, a tela só se atualizava quando
 * algum dado do banco mudava, e um status podia ficar parado por horas.
 */
export function useAgora(intervaloMs: number = 60_000): Date {
  const [agora, setAgora] = useState(() => new Date());

  useEffect(() => {
    let temporizador: ReturnType<typeof setTimeout>;
    function agendar() {
      // Alinha na virada do minuto, como um relógio de parede.
      const espera = intervaloMs - (Date.now() % intervaloMs) + 50;
      temporizador = setTimeout(() => {
        setAgora(new Date());
        agendar();
      }, espera);
    }
    agendar();
    // Abas em segundo plano atrasam os temporizadores; ao voltar, atualiza já.
    const aoVoltar = () => {
      if (document.visibilityState === "visible") setAgora(new Date());
    };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      clearTimeout(temporizador);
      document.removeEventListener("visibilitychange", aoVoltar);
    };
  }, [intervaloMs]);

  return agora;
}
