"use client";

import { useCallback } from "react";
import { useFormatter } from "next-intl";

/**
 * Formata um período de reserva ("sáb., 10/10, 14:00 – 16:00", ou com as duas
 * datas quando ele atravessa dias), no idioma e no fuso do laboratório
 * configurados no next-intl.
 */
export function useFormatarPeriodo(): (inicio: Date, fim: Date) => string {
  const formatar = useFormatter();
  return useCallback(
    (inicio: Date, fim: Date) =>
      formatar.dateTimeRange(inicio, fim, {
        weekday: "short",
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      }),
    [formatar],
  );
}
