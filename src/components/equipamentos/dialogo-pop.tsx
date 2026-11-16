"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link2 } from "lucide-react";

import { EquipamentoInvalidoError, equipamentoService } from "@/services/equipamento.service";
import type { Equipamento } from "@/models/equipamento";
import { Dialogo } from "@/components/ui/dialogo";
import { Botao } from "@/components/ui/botao";
import { Campo } from "@/components/ui/campo";
import { Alerta } from "@/components/ui/alerta";
import { notificar } from "@/components/ui/toast";

const ID_FORMULARIO = "formulario-pop";

/**
 * CAMADA DE APRESENTAÇÃO — atalho do Coordenador para cadastrar o POP de um
 * equipamento que ainda não tem (RF-10), direto do cartão da lista, sem abrir
 * o formulário completo. Grava pela mesma edição do equipamento, que valida
 * o link (só http/https).
 */
export function DialogoPop({
  equipamento,
  aoFechar,
}: {
  /** `null` com a janela fechada. */
  equipamento: Equipamento | null;
  aoFechar: () => void;
}) {
  const t = useTranslations("equipamentos");
  const [link, setLink] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Limpa o campo cada vez que a janela abre para outro equipamento.
  const [aberto, setAberto] = useState<string | null>(null);
  const idAtual = equipamento?.id ?? null;
  if (idAtual !== aberto) {
    setAberto(idAtual);
    setLink("");
    setErro(null);
  }

  function fechar() {
    if (!salvando) aoFechar();
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!equipamento?.id) return;
    if (!link.trim()) {
      setErro(t("pop.vazio"));
      return;
    }
    setErro(null);
    setSalvando(true);
    try {
      await equipamentoService.editar(equipamento.id, {
        nome: equipamento.nome,
        descricao: equipamento.descricao,
        linkPop: link,
      });
      notificar(t("pop.salvo", { nome: equipamento.nome }));
      aoFechar();
    } catch (falha) {
      setErro(falha instanceof EquipamentoInvalidoError ? t("form.erros.popInvalido") : t("pop.erro"));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Dialogo
      aberto={equipamento !== null}
      aoFechar={fechar}
      titulo={t("pop.titulo")}
      descricao={equipamento ? t("pop.descricao", { nome: equipamento.nome }) : undefined}
      rodape={
        <>
          <Botao variante="contorno" onClick={fechar} disabled={salvando}>
            {t("form.cancelar")}
          </Botao>
          <Botao type="submit" form={ID_FORMULARIO} variante="ouro" carregando={salvando}>
            {t("pop.salvar")}
          </Botao>
        </>
      }
    >
      <form id={ID_FORMULARIO} onSubmit={salvar} noValidate className="flex flex-col gap-4">
        <Campo
          type="url"
          rotulo={t("form.linkPop")}
          icone={Link2}
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder={t("form.linkPopPlaceholder")}
          autoComplete="off"
          autoFocus
          classeContainer="bg-white"
        />
        {erro && <Alerta>{erro}</Alerta>}
      </form>
    </Dialogo>
  );
}
