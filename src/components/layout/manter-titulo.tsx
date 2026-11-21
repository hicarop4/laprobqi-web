"use client";

import { useEffect } from "react";

/**
 * Mantém o título da página anterior na aba enquanto o da nova não chega.
 *
 * Desde o Next 15.2, o título das páginas dinâmicas chega em streaming: na
 * troca de página o `<title>` antigo sai antes do novo chegar, e nesse
 * intervalo a aba mostra o endereço do site. Desligar o streaming
 * (`htmlLimitedBots`) faria a navegação esperar a página inteira e pularia o
 * esqueleto de carregamento (`loading.tsx`). Aqui, quando o `<head>` fica sem
 * título, entra um provisório com o último título conhecido, retirado assim
 * que o novo aparece.
 */
export function ManterTitulo() {
  useEffect(() => {
    let ultimo = document.title;
    let provisorio: HTMLTitleElement | null = null;

    function conferir() {
      const real = Array.from(document.querySelectorAll("title")).find(
        (t) => t !== provisorio && t.textContent,
      );
      if (real) {
        ultimo = real.textContent ?? ultimo;
        provisorio?.remove();
        provisorio = null;
      } else if (!provisorio && ultimo) {
        provisorio = document.createElement("title");
        provisorio.textContent = ultimo;
        document.head.appendChild(provisorio);
      }
    }

    const observador = new MutationObserver(conferir);
    observador.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => {
      observador.disconnect();
      provisorio?.remove();
    };
  }, []);

  return null;
}
