"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { FirebaseError } from "firebase/app";
import { Mail, User } from "lucide-react";

import { usuarioService } from "@/services/usuario.service";
import { useAuthStore } from "@/stores/auth.store";
import { NivelAcesso } from "@/models/usuario";
import { EmailJaCadastradoError } from "@/repositories/conta.repository";
import { Dialogo } from "@/components/ui/dialogo";
import { Campo } from "@/components/ui/campo";
import { Botao } from "@/components/ui/botao";
import { Alerta } from "@/components/ui/alerta";
import { DURACAO_SUCESSO_MS, notificar } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

const ID_FORMULARIO = "formulario-membro";

/**
 * Janela de cadastro de membro pelo Coordenador (RF-01, RF-02; caso de uso
 * Autenticar-se, fluxo alternativo 2a, agora conduzido pela coordenação).
 * Não pede senha: o membro define a dele pelo e-mail que recebe.
 */
export function FormularioMembro({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void }) {
  const t = useTranslations("membros");
  const tPerfil = useTranslations("perfil");
  const coordenador = useAuthStore((s) => s.usuario);
  const [erro, setErro] = useState<string | null>(null);

  const esquema = useMemo(
    () =>
      z.object({
        nome: z.string().trim().min(1, t("formulario.erros.nomeObrigatorio")),
        email: z.string().trim().email(t("formulario.erros.emailInvalido")),
        nivelAcesso: z.nativeEnum(NivelAcesso),
      }),
    [t],
  );
  type Dados = z.infer<typeof esquema>;

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<Dados>({
    resolver: zodResolver(esquema),
    defaultValues: { nome: "", email: "", nivelAcesso: NivelAcesso.ALUNO },
  });
  const nivel = watch("nivelAcesso");

  function fechar() {
    if (isSubmitting) return;
    reset();
    setErro(null);
    aoFechar();
  }

  function traduzirErro(e: unknown): string {
    if (e instanceof EmailJaCadastradoError) return t("formulario.erros.emailEmUso");
    if (e instanceof FirebaseError) {
      if (e.code === "permission-denied") return t("formulario.erros.semPermissao");
      if (e.code === "auth/network-request-failed" || e.code === "unavailable")
        return t("formulario.erros.conexao");
      if (e.code === "auth/invalid-email") return t("formulario.erros.emailInvalido");
    }
    return t("formulario.erros.inesperado");
  }

  async function enviar(dados: Dados) {
    if (!coordenador) return;
    setErro(null);
    try {
      const { usuario, emailEnviado } = await usuarioService.cadastrarMembro(
        dados,
        coordenador.id,
      );
      // Um segundo a mais que os outros avisos: a mensagem traz o e-mail
      // para onde foi o link, e dá tempo de conferir.
      notificar(
        emailEnviado ? t("sucesso", { email: usuario.email }) : t("sucessoSemEmail"),
        emailEnviado ? "sucesso" : "erro",
        { duracaoMs: DURACAO_SUCESSO_MS + 1000 },
      );
      reset();
      aoFechar();
    } catch (e) {
      setErro(traduzirErro(e));
    }
  }

  const perfis = [
    { valor: NivelAcesso.ALUNO, descricao: t("formulario.perfilAluno") },
    { valor: NivelAcesso.COORDENADOR, descricao: t("formulario.perfilCoordenador") },
  ];

  return (
    <Dialogo
      aberto={aberto}
      aoFechar={fechar}
      titulo={t("formulario.titulo")}
      descricao={t("formulario.descricao")}
      rodape={
        <>
          <Botao variante="contorno" onClick={fechar} disabled={isSubmitting}>
            {t("formulario.cancelar")}
          </Botao>
          <Botao type="submit" form={ID_FORMULARIO} variante="ouro" carregando={isSubmitting}>
            {isSubmitting ? t("formulario.salvando") : t("formulario.salvar")}
          </Botao>
        </>
      }
    >
      <form
        id={ID_FORMULARIO}
        onSubmit={handleSubmit(enviar)}
        noValidate
        className="flex flex-col gap-4"
      >
        <Campo
          rotulo={t("formulario.nome")}
          icone={User}
          autoComplete="off"
          placeholder={t("formulario.nomePlaceholder")}
          erro={errors.nome?.message}
          {...register("nome")}
        />
        <Campo
          type="email"
          rotulo={t("formulario.email")}
          icone={Mail}
          autoComplete="off"
          placeholder={t("formulario.emailPlaceholder")}
          erro={errors.email?.message}
          {...register("email")}
        />

        <fieldset>
          <legend className="mb-1.5 text-[12.5px] font-bold tracking-wide text-tinta-media">
            {t("formulario.perfil")}
          </legend>
          <div role="radiogroup" className="grid gap-2.5 sm:grid-cols-2">
            {perfis.map(({ valor, descricao }) => {
              const ativo = nivel === valor;
              return (
                <button
                  key={valor}
                  type="button"
                  role="radio"
                  aria-checked={ativo}
                  onClick={() => setValue("nivelAcesso", valor)}
                  className={cn(
                    "flex flex-col items-start gap-1 rounded-[13px] border-[1.5px] px-4 py-3 text-left",
                    ativo
                      ? "border-ouro bg-ouro-tint/50"
                      : "border-contorno-forte bg-white hover:border-ouro-borda",
                  )}
                >
                  <span className="text-sm font-extrabold text-tinta">{tPerfil(valor)}</span>
                  <span className="text-[12px] font-semibold leading-snug text-tinta-suave">
                    {descricao}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {erro && <Alerta>{erro}</Alerta>}
      </form>
    </Dialogo>
  );
}
