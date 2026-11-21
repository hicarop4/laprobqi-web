import type { Metadata } from "next";
import localFont from "next/font/local";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTimeZone } from "next-intl/server";
import { AuthProvider } from "@/providers/auth-provider";
import { Notificador } from "@/components/ui/toast";
import { ManterTitulo } from "@/components/layout/manter-titulo";
import "./globals.css";

/**
 * Tipografia do protótipo (Plus Jakarta Sans, licença OFL em `fonts/OFL.txt`).
 * O arquivo fica no próprio projeto: variável, com todos os pesos de 200 a
 * 800, só os caracteres latinos (inclui os acentos do português). Com
 * `next/font/google`, o build baixava a fonte do Google na hora e falhava na
 * Vercel quando o Google respondia com um endereço que o Next não entendia.
 * `next/font` serve a fonte junto com a aplicação, o que evita o salto de
 * layout na troca da fonte de fallback pela definitiva.
 */
const jakarta = localFont({
  src: "./fonts/plus-jakarta-sans-latin.woff2",
  weight: "200 800",
  style: "normal",
  variable: "--fonte-jakarta",
  display: "swap",
  fallback: ["system-ui", "Segoe UI", "Roboto", "Arial", "sans-serif"],
});

export const metadata: Metadata = {
  // Cada página informa o próprio nome (ver `lib/metadados.ts`), e a aba
  // mostra "Estoque · LaProBqi"; sem nome, fica o da aplicação.
  title: { default: "LaProBqi — Gestão do Laboratório", template: "%s · LaProBqi" },
  description:
    "Versão web do sistema de gestão do Laboratório de Processos Bioquímicos e Fermentativos (DTA/UFV).",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getLocale();
  const messages = await getMessages();
  const timeZone = await getTimeZone();

  return (
    <html lang={locale} className={jakarta.variable}>
      <body className="font-sans">
        <NextIntlClientProvider locale={locale} messages={messages} timeZone={timeZone}>
          <AuthProvider>{children}</AuthProvider>
          <Notificador />
          <ManterTitulo />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
