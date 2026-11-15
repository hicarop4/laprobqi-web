import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * Testes unitários das camadas de domínio e de lógica de negócio. Rodam em
 * Node, sem navegador nem Firebase: os services recebem repositórios falsos
 * pelo construtor, e os modelos são funções puras.
 */
export default defineConfig({
  // Componentes testados com renderToStaticMarkup (ex.: o markdown seguro).
  esbuild: { jsx: "automatic" },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
