import type { Localizacao } from "@/models/presenca";

export type MotivoFalhaLocalizacao = "sem-suporte" | "negada" | "indisponivel" | "tempo-esgotado";

/** Falha ao ler a posição; `motivo` permite uma mensagem específica na tela. */
export class LocalizacaoError extends Error {
  constructor(readonly motivo: MotivoFalhaLocalizacao) {
    super(`Não foi possível obter a localização: ${motivo}.`);
    this.name = "LocalizacaoError";
  }
}

/**
 * Tempo máximo para o navegador responder. O GPS do celular pode demorar a
 * fixar dentro do prédio; acima disso, é melhor avisar do que travar a tela.
 */
const TEMPO_LIMITE_MS = 20_000;

/**
 * Posição atual pela API de geolocalização do navegador (RF-04), equivalente
 * ao `getCurrentLocation(PRIORITY_HIGH_ACCURACY)` do Android.
 *
 * `maximumAge: 0` impede reaproveitar uma posição antiga em cache — senão um
 * check-in poderia usar a posição de quando a pessoa ainda estava no
 * laboratório. A API só funciona em contexto seguro (HTTPS ou localhost).
 */
export function obterLocalizacao(): Promise<Localizacao> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      reject(new LocalizacaoError("sem-suporte"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({
          latitude: coords.latitude,
          longitude: coords.longitude,
          precisao: coords.accuracy,
        }),
      (erro) => {
        const motivo: MotivoFalhaLocalizacao =
          erro.code === erro.PERMISSION_DENIED
            ? "negada"
            : erro.code === erro.TIMEOUT
              ? "tempo-esgotado"
              : "indisponivel";
        reject(new LocalizacaoError(motivo));
      },
      { enableHighAccuracy: true, timeout: TEMPO_LIMITE_MS, maximumAge: 0 },
    );
  });
}
