import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const desenvolvimento = process.env.NODE_ENV !== "production";

/**
 * Política de segurança de conteúdo (CSP): de onde a página pode carregar
 * scripts, estilos e imagens e com quem pode conversar. Se um dia um texto do
 * banco virar código na página (XSS), o navegador ainda recusa mandar dados
 * para fora dos serviços do Firebase.
 *
 * - `unsafe-inline` em scripts e estilos: o Next injeta scripts e estilos
 *   inline na página; tirar exigiria nonce em todas as respostas.
 * - `unsafe-eval` só em desenvolvimento, para o recarregamento rápido do Next.
 * - `connect-src`: Firestore, Authentication e a renovação do token, todos em
 *   *.googleapis.com, e o Realtime Database (*.firebaseio.com), que o SDK
 *   pode usar.
 * - `frame-src`: o domínio de autenticação do Firebase, que o SDK de Auth
 *   abre num iframe em alguns fluxos.
 */
const politicaDeConteudo = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${desenvolvimento ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  // `https:`: imagens que os avisos do mural apontam (markdown). Só https —
  // o renderizador recusa http e data: nos avisos.
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com${desenvolvimento ? " ws:" : ""}`,
  "frame-src https://*.firebaseapp.com https://*.web.app",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

/** Cabeçalhos de segurança aplicados a todas as respostas (OWASP). */
const cabecalhosDeSeguranca = [
  { key: "Content-Security-Policy", value: politicaDeConteudo },
  // Ninguém exibe o sistema dentro de um iframe de outro site (clickjacking).
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Links externos (POPs, pasta do Drive) não recebem o endereço interno.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // O sistema não usa câmera, microfone nem localização.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // Só vale em HTTPS; em `localhost` o navegador ignora.
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    // 100 é usada pelo logo (bordas retas em cores chapadas borram na 75);
    // a lista passa a ser obrigatória no Next 16.
    qualities: [75, 100],
  },
  async headers() {
    return [{ source: "/:path*", headers: cabecalhosDeSeguranca }];
  },
};

export default withNextIntl(nextConfig);
