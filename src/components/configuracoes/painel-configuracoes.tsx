"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Globe, Lock, LogOut } from "lucide-react";

import { logout, resetarSenha } from "@/services/auth.service";
import { usuarioService } from "@/services/usuario.service";
import { useAuthStore } from "@/stores/auth.store";
import { isCoordenador } from "@/models/usuario";
import { IDIOMAS, ehIdioma, gravarCookieIdioma, type Idioma } from "@/i18n/idiomas";
import { Avatar, SeloPerfil } from "@/components/layout/selo-perfil";
import { EditorChecklist } from "@/components/configuracoes/editor-checklist";
import { EditorModulos } from "@/components/configuracoes/editor-modulos";
import { Botao } from "@/components/ui/botao";
import { Cartao, TituloCartao } from "@/components/ui/cartao";
import { Alerta } from "@/components/ui/alerta";
import { Esqueleto } from "@/components/ui/esqueleto";
import { notificar } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

/**
 * Corpo da tela de Configurações (RF-17), no layout de cartões do protótipo.
 *
 * O idioma escolhido só vale ao "Salvar configurações", como no protótipo.
 * Salvar grava o cookie lido pelo servidor e chama `router.refresh()`: as
 * mensagens são trocadas sem recarregar a página (RNF-09). A preferência também
 * vai para o perfil no Firestore, para acompanhar o usuário em outro
 * navegador; se essa parte falhar, o idioma já aplicado continua valendo.
 */
export function PainelConfiguracoes() {
  const t = useTranslations("configuracoes");
  const tIdiomas = useTranslations("idiomas");
  const tPerfil = useTranslations("perfil");
  const router = useRouter();
  const localeAtual = useLocale();
  const usuario = useAuthStore((s) => s.usuario);
  const carregando = useAuthStore((s) => s.carregando);
  const definirUsuario = useAuthStore((s) => s.definirUsuario);

  const [idioma, setIdioma] = useState<Idioma>(ehIdioma(localeAtual) ? localeAtual : "pt-BR");
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function alterarSenha() {
    if (!usuario?.email) return;
    setErro(null);
    setAviso(null);
    setEnviando(true);
    try {
      await resetarSenha(usuario.email, localeAtual);
      setAviso(t("emailRedefinicao"));
    } catch {
      setErro(t("falhaEmail"));
    } finally {
      setEnviando(false);
    }
  }

  async function sair() {
    await logout();
    router.push("/login");
  }

  async function salvar() {
    if (!usuario) return;
    setErro(null);
    setSalvando(true);
    let gravouNoPerfil = true;
    try {
      await usuarioService.definirIdioma(usuario.id, idioma);
    } catch {
      gravouNoPerfil = false;
      setErro(t("falhaSalvarPerfil"));
    } finally {
      // Atualiza o store antes do refresh para o AuthProvider não "corrigir"
      // o idioma de volta para o valor antigo do perfil.
      definirUsuario({ ...usuario, idioma });
      gravarCookieIdioma(idioma);
      router.refresh();
      setSalvando(false);
    }
    // Com falha no perfil, o alerta acima já explica; um "salvo com sucesso"
    // junto seria contraditório.
    if (gravouNoPerfil) notificar(MENSAGEM_SALVAS[idioma]);
  }

  if (carregando) return <Esqueleto className="h-64 max-w-[680px]" />;

  if (!usuario) {
    return (
      <Cartao className="max-w-[680px] text-sm font-semibold text-tinta-suave">
        {t("sessaoAusente")}
      </Cartao>
    );
  }

  return (
    <div className="flex max-w-[680px] flex-col gap-[18px]">
      <Cartao como="section">
        <TituloCartao>{t("perfil")}</TituloCartao>
        <div className="flex flex-wrap items-center gap-4">
          <Avatar nome={usuario.nome} className="h-[62px] w-[62px] text-[22px]" />
          <div className="min-w-0 flex-1">
            <p className="text-[17px] font-extrabold text-tinta">{usuario.nome}</p>
            <p className="mt-0.5 truncate text-[13.5px] font-semibold text-tinta-suave">
              {usuario.email}
            </p>
          </div>
          <SeloPerfil
            rotulo={tPerfil(isCoordenador(usuario) ? "seloCOORDENADOR" : "seloALUNO")}
          />
        </div>
      </Cartao>

      <Cartao como="section">
        <TituloCartao id="titulo-idioma">{t("idioma")}</TituloCartao>
        <div role="radiogroup" aria-labelledby="titulo-idioma" className="flex flex-col gap-3 sm:flex-row">
          {IDIOMAS.map((codigo) => {
            const ativo = codigo === idioma;
            return (
              <button
                key={codigo}
                type="button"
                role="radio"
                aria-checked={ativo}
                lang={codigo}
                onClick={() => setIdioma(codigo)}
                className={cn(
                  "flex flex-1 items-center gap-3 rounded-[14px] border-[1.5px] p-[18px] text-left transition-colors",
                  ativo
                    ? "border-ouro bg-ouro-tint/50"
                    : "border-contorno-forte bg-white hover:border-ouro-borda",
                )}
              >
                <Globe aria-hidden className="h-[22px] w-[22px] shrink-0 text-tinta-media" />
                <span className="flex-1 text-sm font-extrabold text-tinta">{tIdiomas(codigo)}</span>
                <span
                  aria-hidden
                  className={cn(
                    "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
                    ativo ? "border-ouro-escuro" : "border-tinta-tenue bg-white",
                  )}
                >
                  {ativo && <span className="h-2.5 w-2.5 rounded-full bg-ouro-escuro" />}
                </span>
              </button>
            );
          })}
        </div>
      </Cartao>

      <Cartao como="section">
        <TituloCartao>{t("seguranca")}</TituloCartao>
        <div className="flex flex-wrap gap-3">
          <Botao variante="contorno" onClick={alterarSenha} carregando={enviando}>
            {!enviando && <Lock aria-hidden className="h-[18px] w-[18px]" />}
            {enviando ? t("enviando") : t("alterarSenha")}
          </Botao>
          <Botao variante="primario" onClick={sair}>
            <LogOut aria-hidden className="h-[18px] w-[18px]" />
            {t("encerrarSessao")}
          </Botao>
        </div>

        {aviso && (
          <Alerta tom="sucesso" className="mt-4">
            {aviso}
          </Alerta>
        )}
      </Cartao>

      {/* Configuração do laboratório, não da conta: só o Coordenador vê. */}
      {isCoordenador(usuario) && <EditorModulos />}
      {isCoordenador(usuario) && <EditorChecklist />}

      {erro && <Alerta>{erro}</Alerta>}

      {/* Rodapé fixo no mobile e alinhado à direita no desktop, como no protótipo. */}
      <div className="sticky bottom-0 -mx-5 flex justify-end border-t border-contorno-suave bg-white px-5 py-3.5 sm:-mx-7 sm:px-7 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0">
        <Botao
          variante="ouro"
          tamanho="lg"
          onClick={salvar}
          carregando={salvando}
          className="w-full lg:w-auto"
        >
          {t("salvar")}
        </Botao>
      </div>
    </div>
  );
}

/**
 * Confirmação já no idioma recém-escolhido. As mensagens do idioma novo só
 * chegam do servidor depois do refresh, por isso este texto não fica em
 * `messages/*.json`.
 */
const MENSAGEM_SALVAS: Record<Idioma, string> = {
  "pt-BR": "Configurações salvas com sucesso",
  en: "Settings saved successfully",
};
