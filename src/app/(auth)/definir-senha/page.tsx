"use client";

/**
 * Tela de definir senha (RF-01), aberta pelo link de acesso do e-mail. Atende
 * o membro recém-cadastrado pelo Coordenador, que ainda não tem senha, e quem
 * pediu "Esqueci minha senha". O link entra na conta; esta tela pede o e-mail
 * de novo, para confirmar, e a senha nova. Ver `lib/link-senha.ts` para o
 * porquê do link de acesso no lugar do e-mail de redefinição de senha.
 */

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link2Off, Lock, Mail } from "lucide-react";

import {
  LinkSenhaInvalidoError,
  PerfilNaoEncontradoError,
  confirmarSessao,
  definirSenhaPeloLink,
  ehLinkDeAcesso,
} from "@/services/auth.service";
import { ROTA_INICIAL, ROTA_LOGIN } from "@/lib/redirecionamento";
import { Botao, variantesBotao } from "@/components/ui/botao";
import { Campo } from "@/components/ui/campo";
import { Cartao } from "@/components/ui/cartao";
import { Alerta } from "@/components/ui/alerta";
import { Esqueleto } from "@/components/ui/esqueleto";
import { Logo } from "@/components/layout/logo";

type Estado = "verificando" | "formulario" | "invalido" | "expirado";

export default function DefinirSenhaPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-areia-superficie px-5 py-12">
      <Cartao tom="branco" className="w-full max-w-md p-8">
        <Logo tamanho={64} prioridade className="mx-auto block" />
        <ConteudoDefinirSenha />
      </Cartao>
    </main>
  );
}

function ConteudoDefinirSenha() {
  const t = useTranslations("definirSenha");
  const router = useRouter();
  const [estado, setEstado] = useState<Estado>("verificando");
  const [erro, setErro] = useState<string | null>(null);

  // O link inteiro (com `apiKey`, `oobCode` e `mode=signIn`) é o que o
  // Firebase confere, então a tela trabalha com o endereço completo.
  useEffect(() => {
    setEstado(ehLinkDeAcesso(window.location.href) ? "formulario" : "invalido");
  }, []);

  const esquema = useMemo(
    () =>
      z
        .object({
          email: z.string().email(t("erros.emailInvalido")),
          senha: z.string().min(6, t("erros.senhaCurta")),
          confirmacao: z.string(),
        })
        .refine((d) => d.senha === d.confirmacao, {
          message: t("erros.naoConferem"),
          path: ["confirmacao"],
        }),
    [t],
  );
  type FormData = z.infer<typeof esquema>;
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(esquema) });

  async function salvar({ email, senha }: FormData) {
    setErro(null);
    try {
      await definirSenhaPeloLink(email, window.location.href, senha);
      // Já entrou pelo link: segue para o sistema, como depois do login.
      if (await confirmarSessao()) router.replace(ROTA_INICIAL);
      else router.replace(`${ROTA_LOGIN}?email=${encodeURIComponent(email.trim())}`);
    } catch (e) {
      if (e instanceof LinkSenhaInvalidoError) {
        if (e.motivo === "email-diferente") setErro(t("erros.emailDiferente"));
        else setEstado(e.motivo);
      } else if (e instanceof PerfilNaoEncontradoError) {
        setErro(t("erros.semPerfil"));
      } else {
        setErro(t("erros.salvar"));
      }
    }
  }

  if (estado === "verificando") return <Esqueleto className="mt-6 h-40" />;

  if (estado === "invalido" || estado === "expirado") {
    return (
      <div className="mt-6 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-[13px] bg-vinho-tint text-vinho">
          <Link2Off aria-hidden className="h-6 w-6" />
        </span>
        <h1 className="mt-4 text-xl font-extrabold text-tinta">{t("invalidoTitulo")}</h1>
        <p className="mt-2 text-[14px] font-medium leading-relaxed text-tinta-suave">
          {t(estado === "expirado" ? "expiradoTexto" : "invalidoTexto")}
        </p>
        <Link href={ROTA_LOGIN} className={variantesBotao({ variante: "primario", className: "mt-7" })}>
          {t("irParaLogin")}
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(salvar)} noValidate className="mt-6 flex flex-col">
      <h1 className="text-center text-xl font-extrabold text-tinta">{t("titulo")}</h1>
      <p className="mt-2 text-center text-[14px] font-medium leading-relaxed text-tinta-suave">
        {t("subtitulo")}
      </p>

      <Campo
        type="email"
        rotulo={t("email")}
        icone={Mail}
        autoComplete="username"
        autoFocus
        erro={errors.email?.message}
        className="mt-6"
        {...register("email")}
      />
      <Campo
        type="password"
        rotulo={t("senha")}
        icone={Lock}
        autoComplete="new-password"
        erro={errors.senha?.message}
        className="mt-4"
        {...register("senha")}
      />
      <Campo
        type="password"
        rotulo={t("confirmacao")}
        icone={Lock}
        autoComplete="new-password"
        erro={errors.confirmacao?.message}
        className="mt-4"
        {...register("confirmacao")}
      />

      {erro && <Alerta className="mt-5">{erro}</Alerta>}

      <Botao type="submit" variante="primario" tamanho="lg" carregando={isSubmitting} className="mt-6">
        {t("salvar")}
      </Botao>
    </form>
  );
}
