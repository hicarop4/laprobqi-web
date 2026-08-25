"use client";

/**
 * Tela de autenticação (RF-01). O protótipo desenha web e mobile como telas
 * distintas, não como a mesma tela redimensionada, e esta implementação
 * respeita isso (RNF-01):
 *
 * - a partir de `lg`: painel de marca vinho à esquerda, formulário à direita,
 *   com botão principal em vinho;
 * - abaixo de `lg`: fundo claro, logo e marca centralizados no topo, e botão
 *   principal no gradiente dourado.
 *
 * Integrada ao Firebase Auth via auth.service; validação client-side com React
 * Hook Form + Zod.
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

/** O contêiner é quem indica o foco — ver a nota em globals.css. */
const CLASSE_CAMPO =
  "flex h-[52px] items-center gap-2.5 rounded-[13px] border-[1.5px] border-contorno-forte bg-white px-3.5 transition-colors focus-within:border-vinho lg:h-[50px] lg:rounded-campo lg:bg-areia-superficie";
const CLASSE_INPUT =
  "w-full border-none bg-transparent text-[14.5px] text-tinta outline-none placeholder:text-tinta-suave";
const CLASSE_ROTULO = "mb-1.5 text-[12.5px] font-bold tracking-wide text-tinta-media";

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

  const botaoEsqueci = recuperacaoEnviada ? (
    <p className="text-[12.5px] font-bold text-positivo">E-mail de recuperação enviado.</p>
  ) : (
    <button
      type="button"
      onClick={handleRecuperarSenha}
      disabled={enviandoRecuperacao}
      className="rounded text-[12.5px] font-bold text-tinta-suave hover:underline disabled:opacity-60 lg:text-[13px] lg:text-vinho"
    >
      {enviandoRecuperacao ? "Enviando…" : "Esqueci minha senha"}
    </button>
  );

  return (
    <main className="min-h-screen lg:flex">
      {/* Painel de marca — apenas no desktop */}
      <div className="relative hidden shrink-0 flex-col justify-between overflow-hidden bg-gradient-to-br from-vinho to-vinho-profundo px-14 py-16 text-white lg:flex lg:w-[46%]">
        <div
          aria-hidden
          className="absolute -bottom-24 -right-24 h-[340px] w-[340px] rounded-full bg-ouro/10"
        />
        <div aria-hidden className="absolute -top-16 right-16 h-44 w-44 rounded-full bg-white/5" />

        <div className="relative flex items-center gap-3.5">
          <Image
            src="/logo.png"
            alt=""
            width={54}
            height={54}
            className="h-[54px] w-[54px] rounded-[13px] bg-white p-1"
          />
          <span className="text-[26px] font-extrabold tracking-[0.1em]">LAPROBQI</span>
        </div>

        <div className="relative">
          <h1 className="text-[38px] font-extrabold leading-tight tracking-tight">
            Gestão do laboratório,
            <br />
            agora na web.
          </h1>
          <p className="mt-5 max-w-md text-[15.5px] font-medium leading-relaxed text-vinho-tint">
            Controle de presença, estoque de reagentes, reservas de equipamentos e
            documentação — acessível de qualquer dispositivo.
          </p>
        </div>

        <p className="relative text-[12.5px] font-semibold text-vinho-tint/80">
          Departamento de Tecnologia de Alimentos · UFV
        </p>
      </div>

      {/* Coluna do formulário */}
      <div className="flex min-h-screen flex-1 flex-col items-center justify-center bg-areia-superficie px-7 py-12 lg:min-h-0 lg:bg-white lg:p-10">
        <div className="w-full max-w-[380px]">
          {/* Marca — apenas no mobile */}
          <div className="flex flex-col items-center text-center lg:hidden">
            <Image
              src="/logo.png"
              alt=""
              width={92}
              height={92}
              priority
              className="h-[92px] w-[92px] object-contain"
            />
            <h1 className="mt-4 text-[31px] font-extrabold tracking-[0.12em] text-vinho">
              LAPROBQI
            </h1>
            <p className="mt-2 text-sm font-semibold leading-snug text-ouro-escuro">
              Laboratório de Processos
              <br />
              Bioquímicos e Fermentativos
            </p>
          </div>

          {/* Cabeçalho — apenas no desktop */}
          <div className="hidden lg:block">
            <h2 className="text-[27px] font-extrabold text-tinta">Entrar</h2>
            <p className="mt-2 text-[14.5px] font-medium text-tinta-suave">
              Acesse sua conta para continuar.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-10 flex flex-col lg:mt-8" noValidate>
            <label htmlFor="email" className={CLASSE_ROTULO}>
              E-mail
            </label>
            <div className={CLASSE_CAMPO}>
              <Mail aria-hidden className="h-[19px] w-[19px] shrink-0 text-tinta-tenue" />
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
              <p className="mt-1.5 text-xs font-semibold text-negativo">{errors.email.message}</p>
            )}

            <label htmlFor="senha" className={`${CLASSE_ROTULO} mt-4`}>
              Senha
            </label>
            <div className={CLASSE_CAMPO}>
              <Lock aria-hidden className="h-[19px] w-[19px] shrink-0 text-tinta-tenue" />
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
              <p className="mt-1.5 text-xs font-semibold text-negativo">{errors.senha.message}</p>
            )}

            {/* Recuperação acima do botão — posição do protótipo web */}
            <div className="mt-2.5 hidden justify-end lg:flex">{botaoEsqueci}</div>

            {erro && (
              <p
                role="alert"
                className="mt-5 rounded-campo border border-vinho/20 bg-vinho-tint px-3.5 py-2.5 text-sm font-semibold text-vinho-escuro"
              >
                {erro}
              </p>
            )}

            {/* Dourado no mobile, vinho no desktop — como no protótipo. */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-6 h-[54px] rounded-[15px] bg-gradient-to-b from-ouro to-ouro-escuro text-[15.5px] font-extrabold uppercase tracking-[0.06em] text-white transition-opacity hover:opacity-95 disabled:opacity-60 lg:h-[52px] lg:rounded-botao lg:bg-vinho lg:bg-none lg:text-[15px] lg:normal-case lg:tracking-wide lg:hover:bg-vinho-escuro"
            >
              {isSubmitting ? "Entrando…" : "Entrar"}
            </button>

            <p className="mt-6 text-center text-[13.5px] font-medium text-tinta-suave">
              <span className="lg:hidden">
                <span className="font-extrabold uppercase tracking-wide text-tinta-fraca">
                  Cadastro em breve
                </span>
              </span>
              <span className="hidden lg:inline">
                Não tem conta?{" "}
                <span className="font-extrabold text-tinta-fraca">Cadastro em breve</span>
              </span>
            </p>

            {/* Recuperação abaixo — posição do protótipo mobile */}
            <div className="mt-3 flex justify-center lg:hidden">{botaoEsqueci}</div>
          </form>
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
