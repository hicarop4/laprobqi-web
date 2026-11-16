"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { ExternalLink, FileText, FolderOpen, Link2, Pencil, Settings2 } from "lucide-react";

import { LinkPastaInvalidoError, documentosService } from "@/services/documentos.service";
import { equipamentoService } from "@/services/equipamento.service";
import { useTempoReal } from "@/hooks/use-tempo-real";
import { useAuthStore } from "@/stores/auth.store";
import { isCoordenador } from "@/models/usuario";
import type { ConfiguracaoDocumentos } from "@/models/documentos";
import type { Equipamento } from "@/models/equipamento";
import { FormularioEquipamento } from "@/components/equipamentos/formulario-equipamento";
import { urlExternaSegura } from "@/lib/url-segura";
import { Dialogo } from "@/components/ui/dialogo";
import { Botao } from "@/components/ui/botao";
import { Campo } from "@/components/ui/campo";
import { Cartao } from "@/components/ui/cartao";
import { Alerta } from "@/components/ui/alerta";
import { Esqueleto } from "@/components/ui/esqueleto";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { notificar } from "@/components/ui/toast";

const ID_FORMULARIO = "formulario-documentos";

/** Classes do link externo com cara de botão. */
const CLASSE_LINK_BOTAO =
  "inline-flex h-12 w-fit items-center gap-2.5 rounded-campo bg-vinho px-5 text-[13.5px] font-extrabold text-white hover:bg-vinho-escuro";

/**
 * CAMADA DE APRESENTAÇÃO — documentos técnicos (RF-16; casos de uso Acessar
 * documentação e Configurar documentos do laboratório). Todos veem a pasta
 * geral do Google Drive e os POPs de cada equipamento (RF-10); só o
 * Coordenador troca o link da pasta e edita o equipamento de cada POP (lápis),
 * na mesma janela usada em Reservas.
 */
export function PainelDocumentos() {
  const t = useTranslations("documentos");
  const usuario = useAuthStore((s) => s.usuario);
  const coordenador = isCoordenador(usuario);
  const [configurando, setConfigurando] = useState(false);
  const [editando, setEditando] = useState<Equipamento | null>(null);
  const { dados: pasta, carregando, erro } = useTempoReal(documentosService.escutar, []);
  const { dados: equipamentos } = useTempoReal(equipamentoService.escutar, []);

  const link = urlExternaSegura(pasta?.urlPastaGoogleDrive);
  const pops = (equipamentos ?? []).flatMap((e) => {
    const pop = urlExternaSegura(e.linkPop);
    return pop ? [{ equipamento: e, pop }] : [];
  });

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="documentos-pasta" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="documentos-pasta" className="text-[16px] font-extrabold text-tinta">
            {t("pasta.titulo")}
          </h2>
          {coordenador && (
            <Botao variante="contorno" onClick={() => setConfigurando(true)}>
              <Settings2 aria-hidden className="h-[18px] w-[18px]" />
              {t("pasta.configurar")}
            </Botao>
          )}
        </div>

        {erro && <Alerta>{t("erroCarregar")}</Alerta>}
        {carregando && <Esqueleto className="h-36" />}

        {!carregando && !erro && !link && (
          <EstadoVazio
            icone={FolderOpen}
            titulo={t("pasta.vazia")}
            descricao={coordenador ? t("pasta.vaziaCoordenador") : t("pasta.vaziaAluno")}
          />
        )}

        {!carregando && !erro && link && (
          <Cartao tom="branco" className="flex flex-col gap-4">
            {pasta?.instrucoes && (
              <p className="whitespace-pre-line text-[14px] font-semibold leading-relaxed text-tinta-media">
                {pasta.instrucoes}
              </p>
            )}
            <a href={link} target="_blank" rel="noopener noreferrer" className={CLASSE_LINK_BOTAO}>
              <FolderOpen aria-hidden className="h-[18px] w-[18px]" />
              {t("pasta.abrir")}
              <ExternalLink aria-hidden className="h-4 w-4" />
            </a>
            {pasta?.ultimaAtualizacao && (
              <p className="text-[12px] font-semibold text-tinta-fraca">
                {pasta.atualizadoPor
                  ? t("pasta.atualizadoPor", { quando: pasta.ultimaAtualizacao, quem: pasta.atualizadoPor })
                  : t("pasta.atualizado", { quando: pasta.ultimaAtualizacao })}
              </p>
            )}
          </Cartao>
        )}
      </section>

      <section aria-labelledby="documentos-pops" className="flex flex-col gap-4">
        <h2 id="documentos-pops" className="text-[16px] font-extrabold text-tinta">
          {t("pops.titulo")}
        </h2>
        {/* 1 coluna no celular, 2 no tablet e 3 no desktop. */}
        {!equipamentos && (
          <ul aria-hidden className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <li key={i}>
                <Esqueleto className="h-[72px]" />
              </li>
            ))}
          </ul>
        )}
        {equipamentos && pops.length === 0 && <EstadoVazio icone={FileText} titulo={t("pops.vazio")} />}
        {pops.length > 0 && (
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {pops.map(({ equipamento: e, pop }) => (
              <li
                key={e.id}
                // min-w-0: sem isso o item da grade cresce com o nome e o
                // truncamento não acontece.
                className="flex min-w-0 items-center rounded-cartao border border-contorno bg-white hover:border-vinho/40"
              >
                <a
                  href={pop}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-cartao p-4"
                >
                  <span
                    aria-hidden
                    className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] bg-vinho-tint text-vinho"
                  >
                    <FileText className="h-[18px] w-[18px]" />
                  </span>
                  {/* Nome longo termina em reticências, numa linha só; o nome
                      inteiro aparece ao passar o mouse. */}
                  <span title={e.nome} className="min-w-0 flex-1 truncate text-[14px] font-extrabold text-tinta">
                    {e.nome}
                  </span>
                  <ExternalLink aria-hidden className="h-4 w-4 shrink-0 text-tinta-fraca" />
                  <span className="sr-only">{t("pops.abreEmNovaAba")}</span>
                </a>
                {coordenador && (
                  <button
                    type="button"
                    onClick={() => setEditando(e)}
                    aria-label={t("pops.editar", { nome: e.nome })}
                    title={t("pops.editar", { nome: e.nome })}
                    className="mr-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-tinta-suave hover:bg-vinho-tint hover:text-vinho"
                  >
                    <Pencil aria-hidden className="h-4 w-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {coordenador && (
        <FormularioEquipamento
          aberto={editando !== null}
          aoFechar={() => setEditando(null)}
          equipamento={editando ?? undefined}
        />
      )}

      {coordenador && (
        <FormularioPasta
          aberto={configurando}
          aoFechar={() => setConfigurando(false)}
          atual={pasta ?? null}
          email={usuario?.email ?? ""}
        />
      )}
    </div>
  );
}

/** Janela do Coordenador para trocar o link e as instruções da pasta. */
function FormularioPasta({
  aberto,
  aoFechar,
  atual,
  email,
}: {
  aberto: boolean;
  aoFechar: () => void;
  atual: ConfiguracaoDocumentos | null;
  email: string;
}) {
  const t = useTranslations("documentos.form");
  const idInstrucoes = useId();
  const [url, setUrl] = useState("");
  const [instrucoes, setInstrucoes] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Preenche só quando a janela abre: `atual` vem de uma escuta em tempo real,
  // e reiniciar a cada mudança apagaria o que estava sendo digitado.
  const [estavaAberto, setEstavaAberto] = useState(false);
  if (aberto !== estavaAberto) {
    setEstavaAberto(aberto);
    if (aberto) {
      setUrl(atual?.urlPastaGoogleDrive ?? "");
      setInstrucoes(atual?.instrucoes ?? "");
      setErro(null);
    }
  }

  function fechar() {
    if (!salvando) aoFechar();
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setSalvando(true);
    try {
      await documentosService.salvar({ url, instrucoes }, email);
      notificar(t("salvo"));
      aoFechar();
    } catch (falha) {
      setErro(falha instanceof LinkPastaInvalidoError ? t("erros.linkInvalido") : t("erros.salvar"));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Dialogo
      aberto={aberto}
      aoFechar={fechar}
      titulo={t("titulo")}
      descricao={t("descricao")}
      rodape={
        <>
          <Botao variante="contorno" onClick={fechar} disabled={salvando}>
            {t("cancelar")}
          </Botao>
          <Botao type="submit" form={ID_FORMULARIO} variante="ouro" carregando={salvando}>
            {t("salvar")}
          </Botao>
        </>
      }
    >
      <form id={ID_FORMULARIO} onSubmit={salvar} noValidate className="flex flex-col gap-4">
        <Campo
          type="url"
          rotulo={t("link")}
          icone={Link2}
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://drive.google.com/drive/folders/…"
          autoComplete="off"
          classeContainer="bg-white"
        />
        <div className="flex flex-col">
          <label
            htmlFor={idInstrucoes}
            className="mb-1.5 text-[12.5px] font-bold tracking-wide text-tinta-media"
          >
            {t("instrucoes")}
          </label>
          <textarea
            id={idInstrucoes}
            value={instrucoes}
            onChange={(e) => setInstrucoes(e.target.value)}
            placeholder={t("instrucoesPlaceholder")}
            rows={3}
            className="resize-y rounded-campo border-[1.5px] border-contorno-forte bg-white px-3.5 py-3 text-[14.5px] text-tinta outline-none transition-colors placeholder:text-tinta-suave focus:border-vinho"
          />
        </div>
        {erro && <Alerta>{erro}</Alerta>}
      </form>
    </Dialogo>
  );
}
