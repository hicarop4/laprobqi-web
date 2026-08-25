import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
    "./src/providers/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Identidade visual do LaProBqi (ajustar à paleta definitiva do laboratório)
        laprobqi: {
          DEFAULT: "#1b5e20",
          claro: "#4c8c4a",
          escuro: "#003300",
        },
      },
    },
  },
  plugins: [],
};

export default config;
