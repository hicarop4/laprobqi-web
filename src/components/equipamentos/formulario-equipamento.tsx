"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Link2, Wrench } from "lucide-react";

import { EquipamentoInvalidoError, equipamentoService } from "@/services/equipamento.service";
import type { Equipamento } from "@/models/equipamento";
import { Dialogo } from "@/components/ui/dialogo";
import { Botao } from "@/components/ui/botao";
import { Campo } from "@/components/ui/campo";
import { Alerta } from "@/components/ui/alerta";
import { notificar } from "@/components/ui/toast";

const ID_FORMULARIO = "formulario-equipamento";

/**
 * Cadastro e edição de equipamento, exclusivos do Coordenador (RF-10; caso de
 * uso Gerenciar equipamentos). A validação — nome obrigatório e POP só como
 * link http(s) — é do service.
 */
export function FormularioEquipamento({
  aberto,
  aoFechar,
  equipamento,
}: {
  aberto: boolean;
  aoFechar: () => void;
  /** Ausente para cadastrar um novo. */
  equipamento?: Equipamento;
}) {
  const t = useTranslations("equipamentos.form");
  const idDescricao = useId();
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [linkPop, setLinkPop] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Preenche só quando a janela ABRE. O equipamento vem de uma escuta em
  // tempo real, e um uso que começa ou termina muda o objeto; reiniciar a
  // cada mudança apagaria o que o Coordenador estava digitando.
  const [estavaAberto, setEstavaAberto] = useState(false);
  if (aberto !== estavaAberto) {
    setEstavaAberto(aberto);
    if (aberto) {
      setNome(equipamento?.nome ?? "");
      setDescricao(equipamento?.descricao ?? "");
      setLinkPop(equipamento?.linkPop ?? "");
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
      const dados = { nome, descricao, linkPop };
      if (equipamento?.id) await equipamentoService.editar(equipamento.id, dados);
      else await equipamentoService.cadastrar(dados);
      notificar(t("salvo"));
      aoFechar();
    } catch (falha) {
      if (falha instanceof EquipamentoInvalidoError) {
        setErro(falha.motivo === "nome-vazio" ? t("erros.nomeVazio") : t("erros.popInvalido"));
      } else {
        setErro(t("erros.salvar"));
      }
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Dialogo
      aberto={aberto}
      aoFechar={fechar}
      titulo={equipamento ? t("tituloEditar") : t("tituloNovo")}
      descricao={t("descricaoDialogo")}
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
          rotulo={t("nome")}
          icone={Wrench}
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder={t("nomePlaceholder")}
          autoComplete="off"
          classeContainer="bg-white"
        />
        <div className="flex flex-col">
          <label
            htmlFor={idDescricao}
            className="mb-1.5 text-[12.5px] font-bold tracking-wide text-tinta-media"
          >
            {t("descricaoCampo")}
          </label>
          <textarea
            id={idDescricao}
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            placeholder={t("descricaoPlaceholder")}
            rows={3}
            className="resize-y rounded-campo border-[1.5px] border-contorno-forte bg-white px-3.5 py-3 text-[14.5px] text-tinta outline-none transition-colors placeholder:text-tinta-suave focus:border-vinho"
          />
        </div>
        <Campo
          type="url"
          rotulo={t("linkPop")}
          icone={Link2}
          value={linkPop}
          onChange={(e) => setLinkPop(e.target.value)}
          placeholder={t("linkPopPlaceholder")}
          autoComplete="off"
          classeContainer="bg-white"
        />
        {erro && <Alerta>{erro}</Alerta>}
      </form>
    </Dialogo>
  );
}
