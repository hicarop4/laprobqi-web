"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { FirebaseError } from "firebase/app";
import { MailCheck, Search, UserPlus, UserX, Users } from "lucide-react";

import { usuarioService } from "@/services/usuario.service";
import { useTempoReal } from "@/hooks/use-tempo-real";
import { useAuthStore } from "@/stores/auth.store";
import {
  NivelAcesso,
  StatusCadastro,
  aguardaPrimeiroAcesso,
  type Usuario,
} from "@/models/usuario";
import { Avatar } from "@/components/layout/selo-perfil";
import { FormularioMembro } from "@/components/membros/formulario-membro";
import { CabecalhoPagina } from "@/components/ui/cabecalho-pagina";
import { Botao } from "@/components/ui/botao";
import { Campo } from "@/components/ui/campo";
import { Cartao } from "@/components/ui/cartao";
import { Selo } from "@/components/ui/selo";
import { Alerta } from "@/components/ui/alerta";
import { Esqueleto } from "@/components/ui/esqueleto";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { DialogoConfirmacao } from "@/components/ui/dialogo-confirmacao";
import { notificar } from "@/components/ui/toast";

function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/**
 * Tela "Membros" do Coordenador: lista em tempo real de quem tem acesso ao
 * sistema e o cadastro de novos membros. Substitui o autocadastro, que a web
 * não oferece — só o Coordenador cria contas.
 */
export function ListaMembros() {
  const t = useTranslations("membros");
  const usuarioAtual = useAuthStore((s) => s.usuario);
  const [busca, setBusca] = useState("");
  const [formularioAberto, setFormularioAberto] = useState(false);
  const { dados, carregando, erro } = useTempoReal(usuarioService.escutar, []);

  const membros = useMemo(() => {
    const termo = normalizar(busca.trim());
    if (!termo) return dados ?? [];
    return (dados ?? []).filter(
      (u) => normalizar(u.nome).includes(termo) || normalizar(u.email).includes(termo),
    );
  }, [dados, busca]);

  return (
    <>
      <CabecalhoPagina
        titulo={t("titulo")}
        descricao={t("descricao")}
        acoes={
          <Botao variante="primario" onClick={() => setFormularioAberto(true)}>
            <UserPlus aria-hidden className="h-[18px] w-[18px]" />
            {t("cadastrar")}
          </Botao>
        }
      />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Campo
          type="search"
          rotulo={t("buscarRotulo")}
          rotuloOculto
          icone={Search}
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder={t("buscar")}
          className="w-full max-w-sm"
          classeContainer="h-[46px]"
        />
        {dados && (
          <p className="text-[13px] font-bold text-tinta-fraca">{t("total", { n: dados.length })}</p>
        )}
      </div>

      {carregando && (
        <div aria-hidden className="flex flex-col gap-3">
          {[0, 1, 2].map((i) => (
            <Esqueleto key={i} className="h-[76px]" />
          ))}
        </div>
      )}

      {erro && <Alerta>{t("erroCarregar")}</Alerta>}

      {!carregando && !erro && membros.length === 0 && (
        <EstadoVazio
          icone={Users}
          titulo={busca ? t("vazioBusca", { termo: busca }) : t("vazio")}
        />
      )}

      {!carregando && !erro && membros.length > 0 && (
        <ul className="flex flex-col gap-3">
          {membros.map((membro) => (
            <LinhaMembro
              key={membro.id}
              membro={membro}
              ehVoce={membro.id === usuarioAtual?.id}
              coordenadorId={usuarioAtual?.id ?? ""}
            />
          ))}
        </ul>
      )}

      <FormularioMembro aberto={formularioAberto} aoFechar={() => setFormularioAberto(false)} />
    </>
  );
}

function LinhaMembro({
  membro,
  ehVoce,
  coordenadorId,
}: {
  membro: Usuario;
  ehVoce: boolean;
  coordenadorId: string;
}) {
  const t = useTranslations("membros");
  const tPerfil = useTranslations("perfil");
  const [enviando, setEnviando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);

  async function reenviar() {
    setEnviando(true);
    try {
      await usuarioService.reenviarAcesso(membro.email);
      notificar(t("reenviado", { email: membro.email }));
    } catch (e) {
      // O código do Firebase fica no console para o diagnóstico. Na Vercel, o
      // mais comum é `auth/unauthorized-continue-uri`: o domínio do site não
      // está em Authentication → Configurações → Domínios autorizados.
      console.error("Falha ao reenviar o acesso:", e);
      notificar(t("falhaReenviar", { email: membro.email }), "erro");
    } finally {
      setEnviando(false);
    }
  }

  async function excluir(): Promise<string | void> {
    try {
      await usuarioService.excluirMembro(membro, coordenadorId);
      notificar(t("membroExcluido", { nome: membro.nome || membro.email }));
    } catch (e) {
      if (e instanceof FirebaseError && e.code === "permission-denied") {
        return t("erroExcluirPermissao");
      }
      return t("erroExcluir");
    }
  }

  const coordenador = membro.nivelAcesso === NivelAcesso.COORDENADOR;
  const convitePendente = !ehVoce && aguardaPrimeiroAcesso(membro);
  const statusRestrito =
    membro.status === StatusCadastro.PENDENTE || membro.status === StatusCadastro.REJEITADO
      ? membro.status
      : null;

  return (
    <Cartao como="li" tom="branco" className="flex flex-wrap items-center gap-4 py-4">
      <Avatar nome={membro.nome || membro.email} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14.5px] font-extrabold text-tinta">
          {membro.nome || membro.email}
          {ehVoce && (
            <span className="ml-1.5 text-[12px] font-bold text-tinta-fraca">({t("voce")})</span>
          )}
        </p>
        <p className="truncate text-[12.5px] font-semibold text-tinta-suave">{membro.email}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {statusRestrito && (
          <Selo tom={statusRestrito === StatusCadastro.REJEITADO ? "negativo" : "ouro"}>
            {t(`status.${statusRestrito}`)}
          </Selo>
        )}
        <Selo tom={coordenador ? "ouro" : "neutro"}>
          {tPerfil(coordenador ? "seloCOORDENADOR" : "seloALUNO")}
        </Selo>
        {!ehVoce && membro.email && (
          <Botao variante="fantasma" tamanho="sm" onClick={reenviar} carregando={enviando}>
            {!enviando && <MailCheck aria-hidden className="h-4 w-4" />}
            {t("reenviar")}
          </Botao>
        )}
        {!ehVoce && (
          <Botao
            variante="fantasma"
            tamanho="sm"
            onClick={() => setExcluindo(true)}
            className="hover:bg-negativo/10 hover:text-negativo"
          >
            <UserX aria-hidden className="h-4 w-4" />
            {t("excluir")}
          </Botao>
        )}
      </div>

      {!ehVoce && (
        <DialogoConfirmacao
          aberto={excluindo}
          aoFechar={() => setExcluindo(false)}
          titulo={t("excluirTitulo", { nome: membro.nome || membro.email })}
          descricao={t(convitePendente ? "excluirTextoConvite" : "excluirTexto", {
            email: membro.email,
          })}
          rotuloConfirmar={t("excluir")}
          rotuloCancelar={t("manter")}
          perigo
          aoConfirmar={excluir}
        />
      )}
    </Cartao>
  );
}
