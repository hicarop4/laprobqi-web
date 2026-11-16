"use client";

import { useEffect, useState, type DependencyList } from "react";

import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

export interface EstadoTempoReal<T> {
  /** `undefined` até a primeira resposta do banco. */
  dados: T | undefined;
  carregando: boolean;
  erro: Error | null;
}

/**
 * Liga uma tela a uma assinatura em tempo real (RNF-05): a lista se atualiza
 * sozinha quando outro usuário altera o banco, sem recarregar a página.
 *
 * `assinar` recebe os callbacks e devolve a função que encerra a escuta — o
 * formato de `equipamentoService.escutar` e dos demais services, que podem ser
 * passados diretamente: `useTempoReal(equipamentoService.escutar, [])`. A escuta é
 * refeita quando `deps` muda e encerrada quando o componente sai da tela, o
 * que evita listeners órfãos consumindo leituras do Firestore.
 *
 * Uma falha síncrona (Firebase sem credenciais, RNF-04) vira `erro`, em vez de
 * derrubar a árvore de componentes.
 *
 * Quando `deps` muda (outro equipamento, outro período), os dados da escuta
 * anterior são descartados na hora: a tela volta ao carregamento em vez de
 * mostrar, por um instante, o conteúdo de antes como se fosse o novo.
 */
export function useTempoReal<T>(
  assinar: (aoReceber: AoReceber<T>, aoFalhar: AoFalhar) => CancelarEscuta,
  deps: DependencyList,
): EstadoTempoReal<T> {
  const [estado, setEstado] = useState<EstadoTempoReal<T>>({
    dados: undefined,
    carregando: true,
    erro: null,
  });

  useEffect(() => {
    let ativo = true;
    setEstado({ dados: undefined, carregando: true, erro: null });

    let cancelar: CancelarEscuta | undefined;
    try {
      cancelar = assinar(
        (dados) => {
          if (ativo) setEstado({ dados, carregando: false, erro: null });
        },
        (erro) => {
          if (ativo) setEstado((anterior) => ({ ...anterior, carregando: false, erro }));
        },
      );
    } catch (e) {
      const erro = e instanceof Error ? e : new Error(String(e));
      setEstado((anterior) => ({ ...anterior, carregando: false, erro }));
    }

    return () => {
      ativo = false;
      cancelar?.();
    };
    // `assinar` costuma ser uma arrow function nova a cada render; quem decide
    // quando refazer a escuta é `deps`, como num useEffect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return estado;
}
