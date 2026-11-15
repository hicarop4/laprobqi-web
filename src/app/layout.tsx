import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTimeZone } from "next-intl/server";
import { AuthProvider } from "@/providers/auth-provider";
import { Notificador } from "@/components/ui/toast";
import "./globals.css";

/**
 * Tipografia do protótipo. `next/font` hospeda a fonte junto com a aplicação em
 * vez de buscá-la no Google a cada visita, o que evita o salto de layout na
 * troca da fonte de fallback pela definitiva.
 */
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--fonte-jakarta",
  display: "swap",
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
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
