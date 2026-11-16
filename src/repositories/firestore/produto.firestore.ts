import {
  Timestamp,
  collection,
  deleteDoc,
  deleteField,
  doc,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  type DocumentData,
  type Firestore,
} from "firebase/firestore";
import { escutarConfirmado } from "@/repositories/firestore/escuta";

import { FirebaseNaoConfiguradoError, db, firebaseConfigurado } from "@/lib/firebase";
import { COLECOES } from "@/lib/collections";
import { instanteNoLaboratorio } from "@/models/fuso-laboratorio";
import {
  CATEGORIAS_PRODUTO,
  codigoDaCategoria,
  type DadosProduto,
  type NovoProduto,
  type Produto,
} from "@/models/produto";
import {
  ProdutoNaoEncontradoError,
  type ProdutoRepository,
} from "@/repositories/produto.repository";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/**
 * Validade como o Android a deixa: Timestamp, ou, quando a conversão falhou
 * lá, a própria string `dd/MM/yyyy` (`ProdutoRepositoryFirestore.produtoToMap`).
 */
function lerValidade(valor: unknown): Date | null {
  if (valor instanceof Timestamp) return valor.toDate();
  if (typeof valor === "string") {
    const [dia, mes, ano] = valor.split("/");
    return (dia && mes && ano && instanteNoLaboratorio(`${ano}-${mes}-${dia}`)) || null;
  }
  return null;
}

/**
 * Campos do documento a partir dos dados do formulário. Categoria, cor e
 * hexColor são derivados do código e gravados desnormalizados, e `tipo` recebe
 * o mesmo valor de `categoria` — exatamente como o Android grava.
 */
function camposDoDocumento(dados: DadosProduto) {
  const categoria = CATEGORIAS_PRODUTO[dados.codigo];
  return {
    nome: dados.nome,
    tipo: categoria.rotulo,
    categoria: categoria.rotulo,
    codigo: dados.codigo,
    cor: categoria.cor,
    hexColor: categoria.hexColor,
    unidade: dados.unidade,
    validade: dados.validade ? Timestamp.fromDate(dados.validade) : null,
    observacoes: dados.observacoes,
  };
}

/**
 * CAMADA DE ACESSO A DADOS — implementação Firestore do
 * {@link ProdutoRepository}. Única classe que conhece a API do Firestore para
 * o estoque.
 */
export class ProdutoRepositoryFirestore implements ProdutoRepository {
  private readonly colecaoProdutos;

  constructor(private readonly firestore: Firestore = db) {
    this.colecaoProdutos = collection(firestore, COLECOES.PRODUTOS);
  }

  /** Referência da coleção, validando antes as credenciais do Firebase (RNF-04). */
  private get colecao() {
    if (!firebaseConfigurado()) throw new FirebaseNaoConfiguradoError();
    return this.colecaoProdutos;
  }

  /**
   * Converte um documento na entidade. Como no Android, categoria, cor e
   * hexColor saem do código, e o que faltar recebe um valor neutro.
   */
  private mapear(id: string, dados: DocumentData): Produto {
    const codigo = codigoDaCategoria(dados["codigo"]);
    const categoria = CATEGORIAS_PRODUTO[codigo];
    const quantidade = Number(dados["quantidade"]);
    const minimo = dados["quantidadeMinima"];
    return {
      id,
      nome: typeof dados["nome"] === "string" ? dados["nome"] : "",
      codigo,
      categoria: categoria.rotulo,
      tipo: typeof dados["tipo"] === "string" ? dados["tipo"] : categoria.rotulo,
      cor: categoria.cor,
      hexColor: categoria.hexColor,
      quantidade: Number.isFinite(quantidade) ? quantidade : 0,
      unidade: typeof dados["unidade"] === "string" ? dados["unidade"] : "",
      validade: lerValidade(dados["validade"]),
      observacoes: typeof dados["observacoes"] === "string" ? dados["observacoes"] : "",
      ...(typeof minimo === "number" && Number.isFinite(minimo) && { quantidadeMinima: minimo }),
    };
  }

  async criarProduto(dados: NovoProduto): Promise<Produto> {
    const ref = doc(this.colecao);
    // Sem o campo `id`: o Android usa o ID do documento e não grava um campo.
    await setDoc(ref, {
      ...camposDoDocumento(dados),
      quantidade: dados.quantidade,
      ...(dados.quantidadeMinima !== undefined && { quantidadeMinima: dados.quantidadeMinima }),
    });
    const categoria = CATEGORIAS_PRODUTO[dados.codigo];
    return {
      ...dados,
      id: ref.id,
      categoria: categoria.rotulo,
      tipo: categoria.rotulo,
      cor: categoria.cor,
      hexColor: categoria.hexColor,
    };
  }

  async atualizarDados(id: string, dados: DadosProduto): Promise<void> {
    await updateDoc(doc(this.colecao, id), {
      ...camposDoDocumento(dados),
      quantidadeMinima: dados.quantidadeMinima ?? deleteField(),
    });
  }

  async excluirProduto(id: string): Promise<void> {
    await deleteDoc(doc(this.colecao, id));
  }

  alterarQuantidade(id: string, calcular: (atual: number) => number): Promise<number> {
    const ref = doc(this.colecao, id);
    return runTransaction(this.firestore, async (transacao) => {
      const snap = await transacao.get(ref);
      if (!snap.exists()) throw new ProdutoNaoEncontradoError(id);
      const nova = calcular(this.mapear(snap.id, snap.data()).quantidade);
      transacao.update(ref, { quantidade: nova });
      return nova;
    });
  }

  escutarTodosProdutos(aoReceber: AoReceber<Produto[]>, aoFalhar: AoFalhar): CancelarEscuta {
    return escutarConfirmado(
      query(this.colecao, orderBy("nome")),
      // O Firestore ordena por código Unicode e põe "Ácido" depois de "Zinco";
      // a ordem final é a alfabética do português.
      (snap) =>
        aoReceber(
          snap.docs
            .map((d) => this.mapear(d.id, d.data()))
            .sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR", { sensitivity: "base" })),
        ),
      aoFalhar,
    );
  }
}
