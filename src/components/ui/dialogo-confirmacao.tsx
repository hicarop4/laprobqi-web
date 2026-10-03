"use client";

import { useEffect, useState, type ReactNode } from "react";

import { Dialogo } from "@/components/ui/dialogo";
import { Botao } from "@/components/ui/botao";
import { Alerta } from "@/components/ui/alerta";

/**
 * Pergunta de confirmação antes de uma ação que não se desfaz facilmente
 * (cancelar reserva, excluir equipamento). Mostra o erro na própria janela se
 * a ação falhar, e só fecha quando ela termina bem.
 */
export function DialogoConfirmacao({
  aberto,
  aoFechar,
  titulo,
  descricao,
  children,
  rotuloConfirmar,
  rotuloCancelar,
  perigo = false,
  aoConfirmar,
}: {
  aberto: boolean;
  aoFechar: () => void;
  titulo: string;
  descricao?: string;
  children?: ReactNode;
  rotuloConfirmar: string;
  rotuloCancelar: string;
  /** Botão vermelho, para ações destrutivas. */
  perigo?: boolean;
  /** Devolve a mensagem de erro para mostrar, ou nada se deu certo. */
  aoConfirmar: () => Promise<string | void>;
}) {
  const [executando, setExecutando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (aberto) setErro(null);
  }, [aberto]);

  function fechar() {
    if (!executando) aoFechar();
  }

  async function confirmar() {
    setErro(null);
    setExecutando(true);
    try {
      const falha = await aoConfirmar();
      if (falha) setErro(falha);
      else aoFechar();
    } finally {
      setExecutando(false);
    }
  }

  return (
    <Dialogo
      aberto={aberto}
      aoFechar={fechar}
      titulo={titulo}
      descricao={descricao}
      rodape={
        <>
          <Botao variante="contorno" onClick={fechar} disabled={executando}>
            {rotuloCancelar}
          </Botao>
          <Botao variante={perigo ? "perigo" : "primario"} onClick={confirmar} carregando={executando}>
            {rotuloConfirmar}
          </Botao>
        </>
      }
    >
      {children}
      {erro && <Alerta className={children ? "mt-4" : undefined}>{erro}</Alerta>}
    </Dialogo>
  );
}
