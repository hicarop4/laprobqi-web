"use client";

/**
 * Tela de autenticação (RF-01). O protótipo desenha web e mobile como telas
 * distintas, não como a mesma tela redimensionada, e esta implementação
 * respeita isso (RNF-01):
 *
 * - a partir de `lg`: painel de marca vinho à esquerda, formulário à direita,
 *   com botão principal em vinho;
 * - abaixo de `lg`: fundo branco, logo e marca centralizados no topo, e botão
 *   principal em dourado.
 *
 * Não há autocadastro: as contas são criadas pelo Coordenador. No lugar do
 * "Cadastre-se" do protótipo fica a orientação de procurar a coordenação.
 *
 * Integrada ao Firebase Auth via auth.service; validação client-side com React
 * Hook Form + Zod.
 */

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Lock, Mail } from "lucide-react";

import {
  PerfilNaoEncontradoError,
  confirmarSessao,
  login,
  logout,
  resetarSenha,
} from "@/services/auth.service";
import { useAuthStore } from "@/stores/auth.store";
import { destinoSeguro } from "@/lib/redirecionamento";
import { Botao } from "@/components/ui/botao";
import { Campo } from "@/components/ui/campo";
import { Alerta } from "@/components/ui/alerta";
import { Logo } from "@/components/layout/logo";

/** No mobile o campo é branco e um pouco mais alto, como no protótipo. */
const CLASSE_CAMPO_MOBILE = "h-[52px] rounded-[13px] bg-white lg:h-[50px] lg:rounded-campo lg:bg-areia-superficie";

export default function LoginPage() {
  // `useSearchParams` exige um limite de Suspense para a página poder ser
  // pré-renderizada.
  return (
    <Suspense>
      <TelaLogin />
    </Suspense>
  );
}

function TelaLogin() {
  const t = useTranslations("login");
  const idioma = useLocale();
  const router = useRouter();
  const parametros = useSearchParams();
  const destino = destinoSeguro(parametros.get("next"));
  const usuario = useAuthStore((s) => s.usuario);
  // O Firebase ainda está restaurando o usuário salvo no navegador.
  const restaurandoSessao = useAuthStore((s) => s.carregando);
  const definirUsuario = useAuthStore((s) => s.definirUsuario);
  const [erro, setErro] = useState<string | null>(null);
  const [recuperacaoEnviada, setRecuperacaoEnviada] = useState(false);
  const [enviandoRecuperacao, setEnviandoRecuperacao] = useState(false);
  // "verificando": há usuário e o servidor está sendo consultado; "recusada":
  // o servidor não aceitou a sessão, e a tela para em vez de redirecionar.
  const [sessao, setSessao] = useState<"ociosa" | "verificando" | "recusada">("ociosa");
  const [tentativa, setTentativa] = useState(0);

  const esquema = useMemo(
    () =>
      z.object({
        email: z.string().email(t("erros.emailInvalido")),
        senha: z.string().min(6, t("erros.senhaCurta")),
      }),
    [t],
  );
  type FormData = z.infer<typeof esquema>;

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(esquema),
    // Vindo da tela de definir senha, o e-mail já chega preenchido.
    defaultValues: { email: parametros.get("email") ?? "" },
  });

  // Com sessão ativa — recém-entrou, ou voltou com o token expirado —, segue
  // para onde a pessoa queria ir (RF-01). Antes, confirma que o SERVIDOR aceita
  // a sessão: redirecionar só pelo estado do navegador causaria um loop
  // login → página → login sempre que os dois discordassem.
  useEffect(() => {
    if (!usuario) {
      setSessao("ociosa");
      return;
    }
    let ativo = true;
    setSessao("verificando");
    confirmarSessao().then((aceita) => {
      if (!ativo) return;
      if (aceita) router.replace(destino);
      else setSessao("recusada");
    });
    return () => {
      ativo = false;
    };
  }, [usuario, destino, router, tentativa]);

  async function sairDaSessaoRecusada() {
    await logout().catch(() => {});
    definirUsuario(null);
  }

  function traduzirErro(e: unknown): string {
    if (e instanceof PerfilNaoEncontradoError) return t("erros.perfilAusente");
    if (!(e instanceof Error)) return t("erros.credenciais");
    if (
      e.message.includes("invalid-credential") ||
      e.message.includes("wrong-password") ||
      e.message.includes("user-not-found") ||
      e.message.includes("invalid-email")
    )
      return t("erros.credenciais");
    if (e.message.includes("too-many-requests")) return t("erros.muitasTentativas");
    if (e.message.includes("network-request-failed")) return t("erros.conexao");
    return e.message;
  }

  async function onSubmit({ email, senha }: FormData) {
    setErro(null);
    try {
      definirUsuario(await login(email, senha));
    } catch (e) {
      setErro(traduzirErro(e));
    }
  }

  async function handleRecuperarSenha() {
    const email = getValues("email");
    if (!email) {
      setErro(t("informeEmail"));
      return;
    }
    setErro(null);
    setEnviandoRecuperacao(true);
    try {
      await resetarSenha(email, idioma);
      setRecuperacaoEnviada(true);
    } catch (e) {
      setErro(traduzirErro(e));
    } finally {
      setEnviandoRecuperacao(false);
    }
  }

  const botaoEsqueci = recuperacaoEnviada ? (
    <p className="text-[12.5px] font-bold text-positivo">{t("recuperacaoEnviada")}</p>
  ) : (
    <button
      type="button"
      onClick={handleRecuperarSenha}
      disabled={enviandoRecuperacao}
      className="rounded text-[12.5px] font-bold text-tinta-suave hover:underline disabled:opacity-60 lg:text-[13px] lg:text-vinho"
    >
      {enviandoRecuperacao ? t("enviando") : t("esqueci")}
    </button>
  );

  // Quem já entrou antes volta direto: enquanto o Firebase restaura o usuário
  // e o servidor confirma a sessão, mostra só "Entrando…", sem o formulário
  // piscar na tela antes do redirecionamento.
  if (restaurandoSessao || sessao === "verificando") {
    return (
      <main
        role="status"
        className="flex min-h-screen flex-col items-center justify-center gap-4 bg-white"
      >
        <Logo tamanho={72} prioridade />
        <p className="text-[14.5px] font-bold text-tinta-suave">{t("entrando")}</p>
      </main>
    );
  }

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
          <Logo tamanho={54} placa />
          <span className="text-[26px] font-extrabold tracking-[0.1em]">LAPROBQI</span>
        </div>

        <div className="relative">
          <h1 className="text-[38px] font-extrabold leading-tight tracking-tight">
            {t("heroiLinha1")}
            <br />
            {t("heroiLinha2")}
          </h1>
          <p className="mt-5 max-w-md text-[15.5px] font-medium leading-relaxed text-vinho-tint">
            {t("heroiTexto")}
          </p>
        </div>

        <p className="relative text-[12.5px] font-semibold text-vinho-tint/80">
          {t("departamento")}
        </p>
      </div>

      {/* Coluna do formulário */}
      <div className="flex min-h-screen flex-1 flex-col items-center justify-center bg-white px-7 py-12 lg:min-h-0 lg:p-10">
        <div className="w-full max-w-[380px]">
          {/* Marca — apenas no mobile */}
          <div className="flex flex-col items-center text-center lg:hidden">
            <Logo tamanho={92} prioridade />
            <h1 className="mt-4 text-[31px] font-extrabold tracking-[0.12em] text-vinho">
              LAPROBQI
            </h1>
            <p className="mt-2 text-sm font-semibold leading-snug text-ouro-escuro">
              {t("laboratorioLinha1")}
              <br />
              {t("laboratorioLinha2")}
            </p>
          </div>

          {/* Cabeçalho — apenas no desktop */}
          <div className="hidden lg:block">
            <h2 className="text-[27px] font-extrabold text-tinta">{t("titulo")}</h2>
            <p className="mt-2 text-[14.5px] font-medium text-tinta-suave">{t("subtitulo")}</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-10 flex flex-col lg:mt-8" noValidate>
            <Campo
              id="email"
              type="email"
              rotulo={t("email")}
              icone={Mail}
              autoComplete="email"
              placeholder={t("emailPlaceholder")}
              erro={errors.email?.message}
              classeContainer={CLASSE_CAMPO_MOBILE}
              {...register("email")}
            />

            <Campo
              id="senha"
              type="password"
              rotulo={t("senha")}
              icone={Lock}
              autoComplete="current-password"
              placeholder="••••••••"
              erro={errors.senha?.message}
              classeContainer={CLASSE_CAMPO_MOBILE}
              className="mt-4"
              {...register("senha")}
            />

            {/* Recuperação acima do botão — posição do protótipo web */}
            <div className="mt-2.5 hidden justify-end lg:flex">{botaoEsqueci}</div>

            {erro && <Alerta className="mt-5">{erro}</Alerta>}

            {sessao === "recusada" && (
              <div className="mt-5 flex flex-col gap-3">
                <Alerta>{t("erros.sessaoRecusada")}</Alerta>
                <div className="flex flex-wrap gap-3">
                  <Botao variante="contorno" onClick={() => setTentativa((n) => n + 1)}>
                    {t("tentarNovamente")}
                  </Botao>
                  <Botao variante="fantasma" onClick={sairDaSessaoRecusada}>
                    {t("usarOutraConta")}
                  </Botao>
                </div>
              </div>
            )}

            {/* Dourado no mobile, vinho no desktop — como no protótipo. */}
            <Botao
              type="submit"
              variante="ouro"
              tamanho="lg"
              carregando={isSubmitting}
              className="mt-6 h-[54px] rounded-[15px] text-[15.5px] uppercase tracking-[0.06em] lg:h-[52px] lg:rounded-botao lg:bg-vinho lg:text-[15px] lg:normal-case lg:tracking-wide lg:hover:bg-vinho-escuro"
            >
              {isSubmitting ? t("entrando") : t("titulo")}
            </Botao>

            <p className="mt-6 text-center text-[13.5px] font-medium text-tinta-suave">
              {t("semConta")}{" "}
              <span className="font-extrabold text-vinho">{t("pecaAoCoordenador")}</span>
            </p>

            {/* Recuperação abaixo — posição do protótipo mobile */}
            <div className="mt-3 flex justify-center lg:hidden">{botaoEsqueci}</div>
          </form>
        </div>
      </div>
    </main>
  );
}
