"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Megaphone } from "lucide-react";

import { AvisoInvalidoError, avisoService } from "@/services/aviso.service";
import { useAuthStore } from "@/stores/auth.store";
import { LIMITE_CONTEUDO, LIMITE_TITULO, type Aviso } from "@/models/aviso";
import { EditorAviso } from "@/components/avisos/editor-aviso";
import { Dialogo } from "@/components/ui/dialogo";
import { Botao } from "@/components/ui/botao";
import { Campo } from "@/components/ui/campo";
import { Alerta } from "@/components/ui/alerta";
import { notificar } from "@/components/ui/toast";

const ID_FORMULARIO = "formulario-aviso";

/**
 * CAMADA DE APRESENTAÇÃO — publicar ou editar um aviso (só o Coordenador).
 * O texto é escrito no editor visual, com a barra de ícones (como a do
 * WordPress), e guardado como markdown; o modo "Markdown" mostra a marcação
 * para quem quiser mexer nela.
 */
export function FormularioAviso({
  aberto,
  aoFechar,
  aviso,
}: {
  aberto: boolean;
  aoFechar: () => void;
  /** Ausente para publicar um novo. */
  aviso?: Aviso;
}) {
  const t = useTranslations("avisos");
  const usuario = useAuthStore((s) => s.usuario);
  const idConteudo = useId();
  const [titulo, setTitulo] = useState("");
  const [conteudo, setConteudo] = useState("");
  const [fixado, setFixado] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Preenche só quando a janela ABRE: o aviso vem de uma escuta em tempo
  // real, e uma mudança no banco apagaria o que está sendo digitado.
  const [estavaAberto, setEstavaAberto] = useState(false);
  if (aberto !== estavaAberto) {
    setEstavaAberto(aberto);
    if (aberto) {
      setTitulo(aviso?.titulo ?? "");
      setConteudo(aviso?.conteudo ?? "");
      setFixado(aviso?.fixado ?? false);
      setErro(null);
    }
  }

  function fechar() {
    if (!salvando) aoFechar();
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!usuario) return;
    setErro(null);
    setSalvando(true);
    try {
      const dados = { titulo, conteudo, fixado };
      if (aviso) await avisoService.editar(usuario, aviso.id, dados);
      else await avisoService.publicar(usuario, dados);
      notificar(aviso ? t("form.salvo") : t("form.publicado"));
      aoFechar();
    } catch (falha) {
      setErro(
        falha instanceof AvisoInvalidoError
          ? t(`erros.${falha.motivo}`, { titulo: LIMITE_TITULO, conteudo: LIMITE_CONTEUDO })
          : t("erros.salvar"),
      );
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Dialogo
      aberto={aberto}
      aoFechar={fechar}
      titulo={aviso ? t("form.tituloEditar") : t("form.tituloNovo")}
      className="sm:max-w-[680px]"
      rodape={
        <>
          <Botao variante="contorno" onClick={fechar} disabled={salvando}>
            {t("cancelar")}
          </Botao>
          <Botao type="submit" form={ID_FORMULARIO} variante="ouro" carregando={salvando}>
            {aviso ? t("form.salvar") : t("form.publicar")}
          </Botao>
        </>
      }
    >
      <form id={ID_FORMULARIO} onSubmit={salvar} noValidate className="flex flex-col gap-4">
        <Campo
          rotulo={t("form.titulo")}
          icone={Megaphone}
          value={titulo}
          maxLength={LIMITE_TITULO}
          onChange={(e) => setTitulo(e.target.value)}
          placeholder={t("form.tituloPlaceholder")}
          autoComplete="off"
          classeContainer="bg-white"
        />

        <div className="flex flex-col">
          <EditorAviso
            valor={conteudo}
            aoMudar={setConteudo}
            rotulo={t("form.conteudo")}
            idRotulo={idConteudo}
            placeholder={t("form.conteudoPlaceholder")}
          />
          <p className="mt-1.5 text-[12px] font-semibold text-tinta-suave">{t("form.ajudaMarkdown")}</p>
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 text-[14px] font-semibold text-tinta">
          <input
            type="checkbox"
            checked={fixado}
            onChange={(e) => setFixado(e.target.checked)}
            className="h-4 w-4 accent-vinho"
          />
          {t("form.fixar")}
        </label>

        {erro && <Alerta>{erro}</Alerta>}
      </form>
    </Dialogo>
  );
}
