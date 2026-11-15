import { describe, expect, it } from "vitest";

import {
  EstoqueInsuficienteError,
  ProdutoInvalidoError,
  ProdutoService,
  QuantidadeInvalidaError,
} from "./produto.service";
import type { DadosProduto, NovoProduto, Produto } from "@/models/produto";
import type { ProdutoRepository } from "@/repositories/produto.repository";

const dados: DadosProduto = {
  nome: "  Glicose Anidra ",
  codigo: "ACU",
  unidade: "kg",
  validade: null,
  observacoes: " ",
};

/**
 * Repositório em memória com um produto só: o service é testado sem
 * Firestore, graças à injeção pelo construtor (RNF-07).
 */
function montar(quantidade = 5) {
  const estado = { quantidade };
  const criados: NovoProduto[] = [];
  const editados: DadosProduto[] = [];
  const naoUsado = () => {
    throw new Error("não usado neste teste");
  };
  const repo: ProdutoRepository = {
    async criarProduto(novo) {
      criados.push(novo);
      return { ...novo, id: "p1" } as unknown as Produto;
    },
    async atualizarDados(_id, editado) {
      editados.push(editado);
    },
    excluirProduto: naoUsado,
    async alterarQuantidade(_id, calcular) {
      estado.quantidade = calcular(estado.quantidade);
      return estado.quantidade;
    },
    escutarTodosProdutos: naoUsado,
  };
  return { service: new ProdutoService(repo), estado, criados, editados };
}

describe("ProdutoService.cadastrar (RF-11)", () => {
  it("grava nome e observações sem espaços nas pontas", async () => {
    const { service, criados } = montar();
    await service.cadastrar({ ...dados, quantidade: 2 });
    expect(criados[0]).toMatchObject({ nome: "Glicose Anidra", observacoes: "", quantidade: 2 });
  });

  it("recusa nome vazio, unidade fora da lista e quantidade negativa", async () => {
    const { service, criados } = montar();
    const motivo = (novo: NovoProduto) =>
      service.cadastrar(novo).catch((e: ProdutoInvalidoError) => e.motivo);
    expect(await motivo({ ...dados, nome: " ", quantidade: 1 })).toBe("nome-vazio");
    expect(
      await motivo({ ...dados, unidade: "pote" as DadosProduto["unidade"], quantidade: 1 }),
    ).toBe("unidade-invalida");
    expect(await motivo({ ...dados, quantidade: -1 })).toBe("quantidade-invalida");
    expect(await motivo({ ...dados, quantidade: 1, quantidadeMinima: -2 })).toBe("minimo-invalido");
    expect(criados).toHaveLength(0);
  });
});

describe("ProdutoService.editar", () => {
  it("valida antes de gravar", async () => {
    const { service, editados } = montar();
    await expect(
      service.editar("p1", { ...dados, codigo: "XYZ" as DadosProduto["codigo"] }),
    ).rejects.toBeInstanceOf(ProdutoInvalidoError);
    expect(editados).toHaveLength(0);
  });
});

describe("ProdutoService — entradas e saídas (RF-11)", () => {
  it("soma a entrada sem erro de arredondamento", async () => {
    const { service } = montar(0.1);
    expect(await service.registrarEntrada("p1", 0.2)).toBe(0.3);
  });

  it("subtrai a saída e permite zerar o estoque", async () => {
    const { service, estado } = montar(5);
    expect(await service.registrarSaida("p1", 5)).toBe(0);
    expect(estado.quantidade).toBe(0);
  });

  it("recusa saída maior que o disponível no banco (fluxo 4a)", async () => {
    const { service, estado } = montar(2);
    const erro = await service.registrarSaida("p1", 2.5).catch((e) => e);
    expect(erro).toBeInstanceOf(EstoqueInsuficienteError);
    expect((erro as EstoqueInsuficienteError).disponivel).toBe(2);
    expect(estado.quantidade).toBe(2);
  });

  it("recusa quantidade zero, negativa ou não numérica", async () => {
    const { service } = montar();
    for (const q of [0, -1, Number.NaN]) {
      await expect(service.registrarEntrada("p1", q)).rejects.toBeInstanceOf(
        QuantidadeInvalidaError,
      );
      await expect(service.registrarSaida("p1", q)).rejects.toBeInstanceOf(QuantidadeInvalidaError);
    }
  });
});

describe("ProdutoService.importar (Gestão)", () => {
  const novo: NovoProduto = { ...dados, nome: "Etanol", quantidade: 3 };

  it("cria os novos e atualiza os existentes, ajustando a quantidade só se ela mudou", async () => {
    const { service, criados, editados, estado } = montar(5);
    const resultado = await service.importar([
      { linha: 2, nome: "Etanol", situacao: "novo", dados: novo },
      {
        linha: 3,
        nome: "Glicose",
        situacao: "atualizar",
        alvoId: "p1",
        mudancas: ["observacoes"],
        dados: { ...novo, nome: "Glicose", quantidade: 99, observacoes: "seco" },
      },
    ]);
    expect(resultado).toEqual({ gravados: 2, falhas: [] });
    expect(criados).toHaveLength(1);
    expect(editados[0]).toMatchObject({ nome: "Glicose", observacoes: "seco" });
    expect(editados[0]).not.toHaveProperty("quantidade");
    expect(estado.quantidade).toBe(5);
  });

  it("grava a quantidade contada como ajuste de inventário", async () => {
    const { service, estado } = montar(5);
    await service.importar([
      {
        linha: 2,
        nome: "Glicose",
        situacao: "atualizar",
        alvoId: "p1",
        mudancas: ["quantidade"],
        dados: { ...novo, quantidade: 0.1 + 0.2 },
      },
    ]);
    expect(estado.quantidade).toBe(0.3);
  });

  it("ignora linhas iguais, com erro ou sem dados", async () => {
    const { service, criados, editados } = montar();
    const resultado = await service.importar([
      { linha: 2, nome: "A", situacao: "igual", alvoId: "p1", dados: novo },
      { linha: 3, nome: "B", situacao: "erro", erro: "sem-nome" },
      { linha: 4, nome: "C", situacao: "novo" },
    ]);
    expect(resultado).toEqual({ gravados: 0, falhas: [] });
    expect(criados).toHaveLength(0);
    expect(editados).toHaveLength(0);
  });

  it("uma linha recusada não impede as outras e fica listada", async () => {
    const { service, criados } = montar();
    const resultado = await service.importar([
      { linha: 2, nome: "Etanol", situacao: "novo", dados: novo },
      {
        linha: 3,
        nome: "Ruim",
        situacao: "novo",
        dados: { ...novo, nome: "Ruim", unidade: "pote" as NovoProduto["unidade"] },
      },
      { linha: 4, nome: "Negativo", situacao: "novo", dados: { ...novo, quantidade: -1 } },
      { linha: 5, nome: "Metanol", situacao: "novo", dados: { ...novo, nome: "Metanol" } },
    ]);
    expect(resultado).toEqual({
      gravados: 2,
      falhas: [
        { linha: 3, nome: "Ruim" },
        { linha: 4, nome: "Negativo" },
      ],
    });
    expect(criados.map((c) => c.nome)).toEqual(["Etanol", "Metanol"]);
  });

  it("lista a linha cujo produto sumiu do banco antes de importar", async () => {
    const { service } = montar();
    const repo = (service as unknown as { repo: { atualizarDados: () => Promise<void> } }).repo;
    repo.atualizarDados = async () => {
      throw new Error("not-found");
    };
    const resultado = await service.importar([
      {
        linha: 7,
        nome: "Apagado",
        situacao: "atualizar",
        alvoId: "x",
        mudancas: ["nome"],
        dados: novo,
      },
    ]);
    expect(resultado).toEqual({ gravados: 0, falhas: [{ linha: 7, nome: "Apagado" }] });
  });
});
