"use client";

/**
 * Tela de autenticação (RF-01). Integrada ao Firebase Auth via auth.service;
 * validação client-side com React Hook Form + Zod.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { login, resetarSenha } from "@/services/auth.service";
import { useAuthStore } from "@/stores/auth.store";

const esquema = z.object({
  email: z.string().email("E-mail inválido"),
  senha: z.string().min(6, "Mínimo de 6 caracteres"),
});
type FormData = z.infer<typeof esquema>;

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
      router.push("/equipamentos");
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
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 p-8">
      <div>
        <h1 className="text-2xl font-bold text-laprobqi">LaProBqi</h1>
        <p className="mt-1 text-sm text-gray-500">Faça login para continuar</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
        <div className="flex flex-col gap-1">
          <label htmlFor="email" className="text-sm font-medium text-gray-700">
            E-mail
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            className="rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-laprobqi focus:outline-none focus:ring-1 focus:ring-laprobqi"
            {...register("email")}
          />
          {errors.email && (
            <p className="text-xs text-red-600">{errors.email.message}</p>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="senha" className="text-sm font-medium text-gray-700">
            Senha
          </label>
          <input
            id="senha"
            type="password"
            autoComplete="current-password"
            className="rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-laprobqi focus:outline-none focus:ring-1 focus:ring-laprobqi"
            {...register("senha")}
          />
          {errors.senha && (
            <p className="text-xs text-red-600">{errors.senha.message}</p>
          )}
        </div>

        {erro && (
          <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{erro}</p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-md bg-laprobqi px-4 py-2 font-medium text-white hover:bg-laprobqi-escuro disabled:opacity-60"
        >
          {isSubmitting ? "Entrando..." : "Entrar"}
        </button>
      </form>

      <div className="text-center">
        {recuperacaoEnviada ? (
          <p className="text-sm text-green-700">
            E-mail de recuperação enviado. Verifique sua caixa de entrada.
          </p>
        ) : (
          <button
            type="button"
            onClick={handleRecuperarSenha}
            disabled={enviandoRecuperacao}
            className="text-sm text-laprobqi underline-offset-2 hover:underline disabled:opacity-60"
          >
            {enviandoRecuperacao ? "Enviando..." : "Esqueci minha senha"}
          </button>
        )}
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
