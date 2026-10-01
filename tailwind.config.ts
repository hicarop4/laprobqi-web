import type { Config } from "tailwindcss";

/**
 * Tokens de design extraídos do protótipo aprovado ("Protótipo web e mobile
 * para Figma", arquivo `LaProBqi Prototipo.dc.html`). O protótipo é a fonte de
 * verdade visual do projeto — cores novas devem sair de lá, não ser inventadas
 * aqui.
 *
 * A identidade combina o vinho do hexágono do logo com o dourado do líquido do
 * balão volumétrico: vinho para navegação, marca e ações principais; dourado
 * para confirmações e para sinalizar o perfil Coordenador.
 */
const config: Config = {
  content: [
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
    "./src/providers/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        /** Cor primária: marca, navegação ativa, ações principais. */
        vinho: {
          DEFAULT: "#9E1B20",
          escuro: "#7A1418",
          profundo: "#6E1216",
          noturno: "#5C1014",
          tint: "#FBE7E2",
        },
        /** Acento: confirmações e selo de Coordenador. */
        ouro: {
          DEFAULT: "#C7A437",
          escuro: "#B0902B",
          texto: "#A9821E",
          borda: "#EBD08A",
          tint: "#FBF1D6",
        },
        /** Fundos quentes, do mais escuro (palco) ao mais claro. */
        areia: {
          palco: "#ECE6DF",
          superficie: "#FAF6F1",
          cartao: "#FBF8F4",
        },
        /** Bordas, da mais marcada à mais discreta. */
        contorno: {
          DEFAULT: "#EDE5DA",
          forte: "#E6DDD2",
          suave: "#ECE3D8",
        },
        /** Texto, do mais forte ao mais tênue. */
        tinta: {
          DEFAULT: "#2A2024",
          media: "#6B5F58",
          suave: "#9A8E86",
          fraca: "#A89C92",
          tenue: "#B5A99E",
        },
        /** Cores semânticas de feedback. */
        positivo: "#1F8A5B",
        negativo: "#C0392B",
        /** Toast de confirmação ("Configurações salvas"), escuro com check verde. */
        aviso: {
          fundo: "#1F2A22",
          icone: "#7FD49B",
        },
      },
      fontFamily: {
        // Preenchido pela variável de next/font em app/layout.tsx.
        sans: ["var(--fonte-jakarta)", "system-ui", "sans-serif"],
      },
      borderRadius: {
        campo: "12px",
        botao: "13px",
        cartao: "18px",
      },
      boxShadow: {
        cartao: "0 6px 16px -12px rgba(90, 40, 20, .3)",
        "cartao-alto": "0 14px 26px -16px rgba(90, 40, 20, .4)",
        painel: "0 40px 90px -34px rgba(60, 12, 14, .42)",
      },
      keyframes: {
        entrada: {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "none" },
        },
      },
      animation: {
        entrada: "entrada .3s ease",
      },
    },
  },
  plugins: [],
};

export default config;
