import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    // 100 é usada pelo logo (bordas retas em cores chapadas borram na 75);
    // a lista passa a ser obrigatória no Next 16.
    qualities: [75, 100],
  },
};

export default withNextIntl(nextConfig);
