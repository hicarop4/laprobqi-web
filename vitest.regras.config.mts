import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * Testes das Security Rules (`tests/regras`). Ficam fora do `npm run test`
 * porque precisam do emulador do Firestore rodando; use `npm run test:regras`,
 * que sobe o emulador e roda esta configuração dentro dele.
 *
 * Um arquivo por vez: todos compartilham o mesmo banco do emulador, e cada
 * teste o limpa antes de começar.
 */
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["tests/regras/**/*.test.ts"],
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
