"use client";

/**
 * Tela de autenticação (RF-01), no layout do protótipo: painel de marca à
 * esquerda e formulário à direita no desktop; no mobile o painel vira um
 * cabeçalho compacto com o logo. Integrada ao Firebase Auth via auth.service;
 * validação client-side com React Hook Form + Zod.
 */

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Lock, Mail } from "lucide-react";

import { login, resetarSenha } from "@/services/auth.service";
import { useAuthStore } from "@/stores/auth.store";

const esquema = z.object({
  email: z.string().email("E-mail inválido"),
  senha: z.string().min(6, "Mínimo de 6 caracteres"),
});
type FormData = z.infer<typeof esquema>;

const CLASSE_CAMPO =
  "flex h-[50px] items-center gap-2.5 rounded-campo border-[1.5px] border-contorno-forte bg-areia-superficie px-3.5 focus-within:border-vinho";
const CLASSE_INPUT =
  "w-full border-none bg-transparent text-[14.5px] text-tinta outline-none placeholder:text-tinta-suave";

export default function LoginPage() {
  const router = useRouter();
  const definirUsuario = useAuthStore((s) => s.definirUsuario);
  const [erro, setErro] = useState<string | null>(null);
  const [recuperacaoEnviada, setRecuperacaoEnviada] = useState(false);
  const [enviandoRecuperacao, setEnviandoRecuperacao] = useState(false);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(esquema) });

  async function onSubmit({ email, senha }: FormData) {
    setErro(null);
    try {
      const usuario = await login(email, senha);
      definirUsuario(usuario);
      router.push("/inicio");
    } catch (e) {
      setErro(traduzirErro(e));
    }
  }

  async function handleRecuperarSenha() {
    const email = getValues("email");
    if (!email) {
      setErro("Informe o e-mail acima antes de recuperar a senha.");
      return;
    }
    setErro(null);
    setEnviandoRecuperacao(true);
    try {
      await resetarSenha(email);
      setRecuperacaoEnviada(true);
    } catch (e) {
      setErro(traduzirErro(e));
    } finally {
      setEnviandoRecuperacao(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col lg:flex-row">
      {/* Painel de marca */}
      <div className="relative flex shrink-0 flex-col justify-between overflow-hidden bg-gradient-to-br from-vinho to-vinho-profundo px-7 py-8 text-white sm:px-14 lg:w-[46%] lg:py-16">
        <div
          aria-hidden
          className="absolute -bottom-24 -right-24 h-[340px] w-[340px] rounded-full bg-ouro/10"
        />
        <div
          aria-hidden
          className="absolute -top-16 right-16 h-44 w-44 rounded-full bg-white/5"
        />

        <div className="relative flex items-center gap-3.5">
          <Image
            src="/logo.png"
            alt=""
            width={54}
            height={54}
            className="h-11 w-11 rounded-[13px] bg-white p-1 lg:h-[54px] lg:w-[54px]"
          />
          <span className="text-xl font-extrabold tracking-[0.1em] lg:text-[26px]">
            LAPROBQI
          </span>
        </div>

        <div className="relative mt-8 lg:mt-0">
          <h1 className="text-[26px] font-extrabold leading-tight tracking-tight lg:text-[38px]">
            Gestão do laboratório,
            <br />
            agora na web.
          </h1>
          <p className="mt-4 max-w-md text-[14px] font-medium leading-relaxed text-vinho-tint lg:mt-5 lg:text-[15.5px]">
            Controle de presença, estoque de reagentes, reservas de equipamentos e
            documentação — acessível de qualquer dispositivo.
          </p>
        </div>

        <p className="relative mt-8 text-[12.5px] font-semibold text-vinho-tint/80 lg:mt-0">
          Departamento de Tecnologia de Alimentos · UFV
        </p>
      </div>

      {/* Formulário */}
      <div className="flex flex-1 items-center justify-center bg-white p-7 sm:p-10">
        <div className="w-full max-w-[380px]">
          <h2 className="text-[27px] font-extrabold text-tinta">Entrar</h2>
          <p className="mb-8 mt-2 text-[14.5px] font-medium text-tinta-suave">
            Acesse sua conta para continuar.
          </p>

          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col" noValidate>
            <label htmlFor="email" className="mb-1.5 text-[12.5px] font-bold text-tinta-media">
              E-mail
            </label>
            <div className={CLASSE_CAMPO}>
              <Mail aria-hidden className="h-[18px] w-[18px] shrink-0 text-tinta-tenue" />
              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="seu.email@ufv.br"
                aria-invalid={!!errors.email}
                className={CLASSE_INPUT}
                {...register("email")}
              />
            </div>
            {errors.email && (
              <p className="mt-1.5 text-xs font-semibold text-negativo">
                {errors.email.message}
              </p>
            )}

            <label
              htmlFor="senha"
              className="mb-1.5 mt-4 text-[12.5px] font-bold text-tinta-media"
            >
              Senha
            </label>
            <div className={CLASSE_CAMPO}>
              <Lock aria-hidden className="h-[18px] w-[18px] shrink-0 text-tinta-tenue" />
              <input
                id="senha"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                aria-invalid={!!errors.senha}
                className={CLASSE_INPUT}
                {...register("senha")}
              />
            </div>
            {errors.senha && (
              <p className="mt-1.5 text-xs font-semibold text-negativo">
                {errors.senha.message}
              </p>
            )}

            <div className="mt-2.5 flex justify-end">
              {recuperacaoEnviada ? (
                <p className="text-[13px] font-bold text-positivo">
                  E-mail de recuperação enviado.
                </p>
              ) : (
                <button
                  type="button"
                  onClick={handleRecuperarSenha}
                  disabled={enviandoRecuperacao}
                  className="text-[13px] font-bold text-vinho hover:underline disabled:opacity-60"
                >
                  {enviandoRecuperacao ? "Enviando…" : "Esqueci minha senha"}
                </button>
              )}
            </div>

            {erro && (
              <p
                role="alert"
                className="mt-5 rounded-campo border border-vinho/20 bg-vinho-tint px-3.5 py-2.5 text-sm font-semibold text-vinho-escuro"
              >
                {erro}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-6 h-[52px] rounded-botao bg-vinho text-[15px] font-extrabold tracking-wide text-white transition-colors hover:bg-vinho-escuro disabled:opacity-60"
            >
              {isSubmitting ? "Entrando…" : "Entrar"}
            </button>
          </form>

          <p className="mt-6 text-center text-[13.5px] font-medium text-tinta-suave">
            Não tem conta?{" "}
            <span className="font-extrabold text-tinta-fraca">
              Cadastro em breve
            </span>
          </p>
        </div>
      </div>
    </main>
  );
}

function traduzirErro(e: unknown): string {
  if (!(e instanceof Error)) return "Ocorreu um erro inesperado.";
  if (
    e.message.includes("invalid-credential") ||
    e.message.includes("wrong-password") ||
    e.message.includes("user-not-found")
  )
    return "E-mail ou senha incorretos.";
  if (e.message.includes("too-many-requests"))
    return "Muitas tentativas. Tente novamente mais tarde.";
  if (e.message.includes("network-request-failed"))
    return "Erro de conexão. Verifique sua internet.";
  return e.message;
}
