import { describe, expect, it } from "vitest";

import {
  planejarImportacaoEquipamentos,
  planejarImportacaoProdutos,
  type PlanoImportacao,
} from "./importacao";
import { StatusEquipamento, type Equipamento } from "./equipamento";
import { CATEGORIAS_PRODUTO, linhasInventario, type Produto } from "./produto";
import { dataNoLaboratorio, instanteNoLaboratorio } from "./fuso-laboratorio";
import { gerarCsv, lerCsv } from "@/lib/csv";

const glicose: Produto = {
  id: "p1",
  nome: "Glicose Anidra",
  codigo: "ACU",
  categoria: "Açúcares",
  tipo: "Açúcares",
  cor: "Rosa",
  hexColor: "#F48FB1",
  quantidade: 5,
  unidade: "kg",
  validade: null,
  observacoes: "",
};

describe("planejarImportacaoProdutos", () => {
  it("cria produtos novos e reconhece a categoria pelo nome ou pelo código", () => {
    const plano = planejarImportacaoProdutos(
      [
        ["Nome", "Categoria", "Quantidade", "Unidade", "Validade", "Estoque mínimo"],
        ["Ágar", "Meios de Cultura", "250", "g", "31/12/2026", "100"],
        ["Cloreto", "SAIS", "2,5", "Kg", "", ""],
      ],
      [],
    );
    expect(
      plano.ok && plano.linhas.map((l) => [l.situacao, l.dados?.codigo, l.dados?.unidade]),
    ).toEqual([
      ["novo", "MDC", "g"],
      ["novo", "SAIS", "kg"],
    ]);
    expect(plano.ok && plano.linhas[0]!.dados).toMatchObject({
      quantidade: 250,
      quantidadeMinima: 100,
      validade: new Date("2026-12-31T03:00:00Z"),
    });
    expect(plano.ok && plano.linhas[1]!.dados?.quantidade).toBe(2.5);
  });

  it("atualiza o produto de mesmo nome e categoria e lista o que muda", () => {
    const plano = planejarImportacaoProdutos(
      [
        ["nome", "codigo", "quantidade", "unidade"],
        ["glicose anidra", "ACU", "7", "kg"],
      ],
      [glicose],
    );
    expect(plano.ok && plano.linhas[0]).toMatchObject({
      situacao: "atualizar",
      alvoId: "p1",
      mudancas: ["nome", "quantidade"],
    });
  });

  it("marca como igual a linha sem mudanças e mantém o que a planilha não tem", () => {
    const plano = planejarImportacaoProdutos(
      [
        ["Name", "Code", "Unit"],
        ["Glicose Anidra", "ACU", "kg"],
      ],
      [{ ...glicose, observacoes: "Seco", quantidadeMinima: 2 }],
    );
    expect(plano.ok && plano.linhas[0]).toMatchObject({
      situacao: "igual",
      dados: { quantidade: 5, observacoes: "Seco", quantidadeMinima: 2 },
    });
  });

  it("aponta o erro de cada linha sem impedir as outras", () => {
    const plano = planejarImportacaoProdutos(
      [
        ["Nome", "Quantidade", "Unidade", "Validade"],
        ["", "1", "g", ""],
        ["Pote", "1", "pote", ""],
        ["Sem número", "muito", "g", ""],
        ["Data ruim", "1", "g", "amanhã"],
        ["Ok", "1", "g", "2026-01-31"],
        ["Ok", "2", "g", ""],
      ],
      [],
    );
    expect(plano.ok && plano.linhas.map((l) => l.erro ?? l.situacao)).toEqual([
      "sem-nome",
      "unidade-invalida",
      "quantidade-invalida",
      "validade-invalida",
      "novo",
      "repetido",
    ]);
  });

  it("recusa planilha vazia ou sem a coluna de nome", () => {
    expect(planejarImportacaoProdutos([["Nome"]], [])).toEqual({ ok: false, erro: "vazio" });
    expect(planejarImportacaoProdutos([["Qtd"], ["1"]], [])).toEqual({
      ok: false,
      erro: "sem-coluna-nome",
    });
  });
});

describe("planejarImportacaoEquipamentos", () => {
  const autoclave: Equipamento = {
    id: "e1",
    nome: "Autoclave",
    descricao: "75 L",
    status: StatusEquipamento.DISPONIVEL,
    emManutencao: false,
  };

  it("cria, atualiza e recusa POP que não é link http(s)", () => {
    const plano = planejarImportacaoEquipamentos(
      [
        ["Nome", "Descrição", "Link do POP"],
        ["autoclave", "75 L", "https://drive.google.com/x"],
        ["Centrífuga", "Refrigerada", ""],
        ["Estufa", "", "javascript:alert(1)"],
      ],
      [autoclave],
    );
    expect(plano.ok && plano.linhas.map((l) => [l.situacao, l.erro, l.mudancas])).toEqual([
      ["atualizar", undefined, ["nome", "pop"]],
      ["novo", undefined, undefined],
      ["erro", "pop-invalido", undefined],
    ]);
  });
});

// ---------------------------------------------------------------------------
// Casos de borda
// ---------------------------------------------------------------------------

const ptBR = [
  "Nome",
  "Categoria",
  "Tipo",
  "Quantidade",
  "Unidade",
  "Validade",
  "Observações",
  "Código",
  "Cor",
  "Estoque mínimo",
];
const en = [
  "Name",
  "Category",
  "Type",
  "Quantity",
  "Unit",
  "Expiry",
  "Notes",
  "Code",
  "Colour",
  "Minimum stock",
];

function produto(parcial: Partial<Produto> & Pick<Produto, "id" | "nome" | "codigo">): Produto {
  const categoria = CATEGORIAS_PRODUTO[parcial.codigo as keyof typeof CATEGORIAS_PRODUTO];
  return {
    categoria: categoria.rotulo,
    tipo: categoria.rotulo,
    cor: categoria.cor,
    hexColor: categoria.hexColor,
    quantidade: 1,
    unidade: "g",
    validade: null,
    observacoes: "",
    ...parcial,
  };
}

const planoProdutos = (linhas: string[][], existentes: Produto[] = []) =>
  planejarImportacaoProdutos(linhas, existentes);
const situacoes = (plano: PlanoImportacao<unknown>) =>
  plano.ok ? plano.linhas.map((l) => l.erro ?? l.situacao) : plano.erro;

describe("importação de estoque — ida e volta com o Exportar CSV", () => {
  const inventario = [
    produto({
      id: "a",
      nome: "Ácido Cítrico",
      codigo: "ACU",
      quantidade: 2.5,
      unidade: "kg",
      validade: instanteNoLaboratorio("2027-03-01")!,
      observacoes: 'Armário 2, prateleira "B"\nNão misturar',
      quantidadeMinima: 0.5,
    }),
    produto({ id: "b", nome: "=HYPERLINK(1)", codigo: "IND", quantidade: 0, unidade: "un" }),
    produto({ id: "c", nome: "Sacarose", codigo: "ACU", quantidade: 1000, unidade: "mL" }),
    produto({ id: "d", nome: "Sacarose", codigo: "SAIS", quantidade: 0.000001, unidade: "mg" }),
  ];

  it.each([
    ["português", ptBR],
    ["inglês", en],
  ])("reimportar o arquivo exportado em %s não muda nada", (_idioma, cabecalho) => {
    const csv = gerarCsv(cabecalho, linhasInventario(inventario));
    const plano = planoProdutos(lerCsv(csv), inventario);
    expect(situacoes(plano)).toEqual(["igual", "igual", "igual", "igual"]);
    expect(plano.ok && plano.linhas.map((l) => l.alvoId)).toEqual(["a", "b", "c", "d"]);
  });

  it("reimportar depois de o Excel em português regravar com ; vírgula decimal e dd/mm/aaaa", () => {
    const csv = [
      ptBR.join(";"),
      'Ácido Cítrico;Açúcares;Açúcares;2,5;kg;01/03/2027;"Armário 2, prateleira ""B""\nNão misturar";ACU;Rosa;0,5',
    ].join("\r\n");
    expect(situacoes(planoProdutos(lerCsv(csv), inventario))).toEqual(["igual"]);
  });
});

describe("importação de estoque — colunas e cabeçalho", () => {
  it("reconhece o cabeçalho sem diferenciar maiúsculas, acentos e espaços extras", () => {
    const plano = planoProdutos([
      ["  NOME ", "CÓDIGO", "qtd", "UNIDADE", "VENCIMENTO", "Obs", "MINIMO"],
      ["Ágar", "mdc", "1", "G", "2026-12-31", "x", "2"],
    ]);
    expect(plano.ok && plano.linhas[0]!.dados).toMatchObject({
      codigo: "MDC",
      unidade: "g",
      quantidade: 1,
      observacoes: "x",
      quantidadeMinima: 2,
    });
  });

  it("usa a primeira coluna quando o cabeçalho repete o nome", () => {
    const plano = planoProdutos([
      ["Nome", "Nome", "Unidade"],
      ["Primeiro", "Segundo", "g"],
    ]);
    expect(plano.ok && plano.linhas[0]!.nome).toBe("Primeiro");
  });

  it("ignora colunas desconhecidas e aceita as colunas em qualquer ordem", () => {
    const plano = planoProdutos([
      ["Fornecedor", "Unidade", "Nome", "Lote"],
      ["Sigma", "L", "Etanol", "123"],
    ]);
    expect(plano.ok && plano.linhas[0]).toMatchObject({
      situacao: "novo",
      dados: { nome: "Etanol", unidade: "L", codigo: "IND", quantidade: 0 },
    });
  });

  it("numera as linhas como na planilha, contando linhas em branco e o cabeçalho deslocado", () => {
    const plano = planoProdutos(lerCsv("\nNome,Unidade\nA,g\n\n,\nB,g\nC,pote"));
    expect(plano.ok && plano.linhas.map((l) => [l.linha, l.erro ?? l.situacao])).toEqual([
      [3, "novo"],
      [6, "novo"],
      [7, "unidade-invalida"],
    ]);
  });

  it("tolera linhas com menos células que o cabeçalho", () => {
    const plano = planoProdutos([
      ["Nome", "Unidade", "Quantidade", "Validade"],
      ["Etanol", "L"],
    ]);
    expect(plano.ok && plano.linhas[0]).toMatchObject({
      situacao: "novo",
      dados: { quantidade: 0, validade: null },
    });
  });

  it("recusa arquivo vazio, só com cabeçalho ou só com linhas em branco", () => {
    expect(planoProdutos([])).toEqual({ ok: false, erro: "vazio" });
    expect(planoProdutos([["Nome", "Unidade"]])).toEqual({ ok: false, erro: "vazio" });
    expect(planoProdutos([["Nome"], [""], [" "]])).toEqual({ ok: false, erro: "vazio" });
    expect(planoProdutos(lerCsv("\r\n\r\n"))).toEqual({ ok: false, erro: "vazio" });
  });

  it("recusa planilha com um título antes do cabeçalho", () => {
    expect(planoProdutos([["Inventário 2026"], ["Nome", "Unidade"], ["A", "g"]])).toEqual({
      ok: false,
      erro: "sem-coluna-nome",
    });
  });
});

describe("importação de estoque — valores", () => {
  const um = (celulas: Record<string, string>, existentes: Produto[] = []) => {
    const cabecalho = ["Nome", "Unidade", ...Object.keys(celulas)];
    const plano = planoProdutos(
      [cabecalho, ["Produto", "g", ...Object.values(celulas)]],
      existentes,
    );
    return plano.ok ? plano.linhas[0]! : null;
  };

  it.each([
    ["2,5", 2.5],
    ["2.5", 2.5],
    [" 10 ", 10],
    [",5", 0.5],
    ["5,", 5],
    ["0", 0],
    ["0,000001", 0.000001],
  ])("lê a quantidade %j como %d", (texto, valor) => {
    expect(um({ Quantidade: texto })?.dados?.quantidade).toBe(valor);
  });

  it.each(["-1", "'-1", "1.250,5", "1,5,0", "1e3", "abc", "10 g", "R$ 5", "∞"])(
    "recusa a quantidade %j",
    (texto) => {
      expect(um({ Quantidade: texto })?.erro).toBe("quantidade-invalida");
    },
  );

  it.each(["-2", "dois", "1;2"])("recusa o estoque mínimo %j", (texto) => {
    expect(um({ "Estoque mínimo": texto })?.erro).toBe("minimo-invalido");
  });

  it.each([
    ["31/12/2026", "2026-12-31"],
    ["1/2/2026", "2026-02-01"],
    ["01-02-2026", "2026-02-01"],
    ["01.02.2026", "2026-02-01"],
    ["29/02/2028", "2028-02-29"],
    ["2026-12-31", "2026-12-31"],
    ["2026-12-31 00:00:00", "2026-12-31"],
    ["2026-12-31T00:00", "2026-12-31"],
    ["31/12/2026 00:00", "2026-12-31"],
  ])("lê a validade %j como %s no fuso do laboratório", (texto, dia) => {
    const validade = um({ Validade: texto })?.dados?.validade;
    expect(validade && dataNoLaboratorio(validade)).toBe(dia);
  });

  it.each([
    "30/02/2026",
    "29/02/2027",
    "31/04/2026",
    "00/01/2026",
    "12/31/2026",
    "2026-13-01",
    "2026-02-30",
    "2026-12-31abc",
    "31/12/26",
    "dez/2026",
    "amanhã",
  ])("recusa a validade %j", (texto) => {
    expect(um({ Validade: texto })?.erro).toBe("validade-invalida");
  });

  it.each([
    ["mg", "mg"],
    ["Gramas", "g"],
    ["KG", "kg"],
    ["ml", "mL"],
    ["litros", "L"],
    ["g.", "g"],
  ])("normaliza a unidade %j para %s", (texto, unidade) => {
    const plano = planoProdutos([
      ["Nome", "Unidade"],
      ["X", texto],
    ]);
    expect(plano.ok && plano.linhas[0]!.dados?.unidade).toBe(unidade);
  });

  it("recusa produto novo sem unidade ou com unidade desconhecida", () => {
    expect(
      situacoes(
        planoProdutos([
          ["Nome", "Unidade"],
          ["A", ""],
          ["B", "pote"],
        ]),
      ),
    ).toEqual(["unidade-invalida", "unidade-invalida"]);
    expect(situacoes(planoProdutos([["Nome"], ["C"]]))).toEqual(["unidade-invalida"]);
  });

  it("tira as aspas simples que protegem nomes parecidos com fórmula, e só elas", () => {
    const plano = planoProdutos([
      ["Nome", "Unidade"],
      ["'=SOMA(A1)", "g"],
      ["'+5", "g"],
      ["D'Água", "g"],
      ["'Aspas'", "g"],
    ]);
    expect(plano.ok && plano.linhas.map((l) => l.nome)).toEqual([
      "=SOMA(A1)",
      "+5",
      "D'Água",
      "'Aspas'",
    ]);
  });

  it("tira os espaços das pontas das células", () => {
    expect(um({ Observações: "  frágil  " })?.dados?.observacoes).toBe("frágil");
  });
});

describe("importação de estoque — categoria e correspondência", () => {
  const sacaroseAcu = produto({ id: "s1", nome: "Sacarose", codigo: "ACU", unidade: "kg" });
  const sacaroseSais = produto({ id: "s2", nome: "Sacarose", codigo: "SAIS", unidade: "kg" });
  const glicoseAcu = produto({ id: "g1", nome: "Glicose", codigo: "ACU", unidade: "kg" });

  it("dá prioridade ao Código quando Código e Categoria discordam", () => {
    const plano = planoProdutos(
      [
        ["Nome", "Código", "Categoria", "Unidade"],
        ["Glicose", "ACU", "Sais", "kg"],
      ],
      [glicoseAcu],
    );
    expect(plano.ok && plano.linhas[0]).toMatchObject({ situacao: "igual", alvoId: "g1" });
  });

  it("aceita categoria pelo nome sem acento ou em outra caixa", () => {
    const plano = planoProdutos([
      ["Nome", "Categoria", "Unidade"],
      ["X", "acucares", "g"],
      ["Y", "MEIOS DE CULTURA", "g"],
      ["Z", "proteinas e aminoacidos", "g"],
    ]);
    expect(plano.ok && plano.linhas.map((l) => l.dados?.codigo)).toEqual(["ACU", "MDC", "PAA"]);
  });

  it("com categoria não reconhecida, atualiza o único produto de mesmo nome", () => {
    const plano = planoProdutos(
      [
        ["Nome", "Categoria", "Quantidade"],
        ["glicose", "Sugars", "3"],
      ],
      [glicoseAcu],
    );
    expect(plano.ok && plano.linhas[0]).toMatchObject({
      situacao: "atualizar",
      alvoId: "g1",
      dados: { codigo: "ACU", unidade: "kg", quantidade: 3 },
    });
  });

  it("sem categoria e com dois produtos de mesmo nome, cria um não classificado", () => {
    const plano = planoProdutos(
      [
        ["Nome", "Unidade"],
        ["Sacarose", "g"],
      ],
      [sacaroseAcu, sacaroseSais],
    );
    expect(plano.ok && plano.linhas[0]).toMatchObject({
      situacao: "novo",
      dados: { codigo: "IND" },
    });
  });

  it("separa produtos de mesmo nome em categorias diferentes", () => {
    const plano = planoProdutos(
      [
        ["Nome", "Código", "Quantidade"],
        ["Sacarose", "ACU", "1"],
        ["Sacarose", "SAIS", "2"],
      ],
      [sacaroseAcu, sacaroseSais],
    );
    expect(plano.ok && plano.linhas.map((l) => [l.alvoId, l.dados?.quantidade])).toEqual([
      ["s1", 1],
      ["s2", 2],
    ]);
  });

  it("produto com outra categoria reconhecida é um produto novo, não uma troca", () => {
    const plano = planoProdutos(
      [
        ["Nome", "Código", "Unidade"],
        ["Glicose", "COR", "g"],
      ],
      [glicoseAcu],
    );
    expect(plano.ok && plano.linhas[0]).toMatchObject({
      situacao: "novo",
      dados: { codigo: "COR" },
    });
  });

  it("marca repetida a linha que volta com o mesmo nome (sem acento ou caixa) e categoria", () => {
    expect(
      situacoes(
        planoProdutos([
          ["Nome", "Código", "Unidade"],
          ["Ácido", "ACU", "g"],
          ["acido", "acu", "g"],
          ["ACIDO", "SAIS", "g"],
          ["  Ácido  ", "Açúcares", "g"],
        ]),
      ),
    ).toEqual(["novo", "repetido", "novo", "repetido"]);
  });

  it("não confunde nomes parecidos", () => {
    const plano = planoProdutos(
      [
        ["Nome", "Código", "Unidade"],
        ["Glicose Anidra", "ACU", "kg"],
      ],
      [glicoseAcu],
    );
    expect(plano.ok && plano.linhas[0]!.situacao).toBe("novo");
  });
});

describe("importação de estoque — atualização", () => {
  const completo = produto({
    id: "p",
    nome: "Etanol",
    codigo: "IND",
    quantidade: 4,
    unidade: "L",
    validade: instanteNoLaboratorio("2027-01-10")!,
    observacoes: "Inflamável",
    quantidadeMinima: 1,
  });

  it("mantém tudo o que a planilha não traz como coluna", () => {
    const plano = planoProdutos(
      [
        ["Nome", "Código"],
        ["Etanol", "IND"],
      ],
      [completo],
    );
    expect(plano.ok && plano.linhas[0]).toMatchObject({
      situacao: "igual",
      dados: {
        quantidade: 4,
        unidade: "L",
        validade: completo.validade,
        observacoes: "Inflamável",
        quantidadeMinima: 1,
      },
    });
  });

  it("célula vazia limpa validade, observações e mínimo, mas mantém quantidade e unidade", () => {
    const plano = planoProdutos(
      [
        ["Nome", "Código", "Quantidade", "Unidade", "Validade", "Observações", "Estoque mínimo"],
        ["Etanol", "IND", "", "", "", "", ""],
      ],
      [completo],
    );
    const linha = plano.ok ? plano.linhas[0]! : null;
    expect(linha).toMatchObject({
      situacao: "atualizar",
      mudancas: ["validade", "observacoes", "minimo"],
      dados: { quantidade: 4, unidade: "L", validade: null, observacoes: "" },
    });
    expect(linha?.dados).not.toHaveProperty("quantidadeMinima");
  });

  it("lista cada campo que muda", () => {
    const plano = planoProdutos(
      [
        ["Nome", "Código", "Quantidade", "Unidade", "Validade", "Observações", "Estoque mínimo"],
        ["ETANOL", "IND", "4,5", "mL", "11/01/2027", "Ok", "2"],
      ],
      [completo],
    );
    expect(plano.ok && plano.linhas[0]!.mudancas).toEqual([
      "nome",
      "unidade",
      "quantidade",
      "validade",
      "observacoes",
      "minimo",
    ]);
  });

  it("considera igual a mesma quantidade escrita de outro jeito e a mesma data com hora", () => {
    const plano = planoProdutos(
      [
        ["Nome", "Código", "Quantidade", "Validade", "Estoque mínimo"],
        ["Etanol", "IND", "4,000", "10/01/2027 00:00", "1.0"],
      ],
      [completo],
    );
    expect(plano.ok && plano.linhas[0]!.situacao).toBe("igual");
  });

  it("quantidade zero numa atualização é um ajuste válido", () => {
    const plano = planoProdutos(
      [
        ["Nome", "Código", "Quantidade"],
        ["Etanol", "IND", "0"],
      ],
      [completo],
    );
    expect(plano.ok && plano.linhas[0]).toMatchObject({
      situacao: "atualizar",
      mudancas: ["quantidade"],
      dados: { quantidade: 0 },
    });
  });
});

describe("importação de equipamentos — casos de borda", () => {
  const centrifuga: Equipamento = {
    id: "c1",
    nome: "Centrífuga",
    descricao: "Refrigerada",
    linkPop: "https://drive.google.com/pop",
    status: StatusEquipamento.DISPONIVEL,
    emManutencao: false,
  };

  it.each(["POP", "SOP link", "Link", "link pop"])(
    "reconhece os cabeçalhos em inglês e o POP como %j",
    (pop) => {
      const plano = planejarImportacaoEquipamentos(
        [
          ["Equipment", "Description", pop],
          ["Estufa", "37 °C", "https://x.org/pop.pdf"],
        ],
        [],
      );
      expect(plano.ok && plano.linhas[0]!.dados).toEqual({
        nome: "Estufa",
        descricao: "37 °C",
        linkPop: "https://x.org/pop.pdf",
      });
    },
  );

  it("mantém descrição e POP quando a planilha não tem essas colunas", () => {
    const plano = planejarImportacaoEquipamentos([["Nome"], ["Centrífuga"]], [centrifuga]);
    expect(plano.ok && plano.linhas[0]).toMatchObject({
      situacao: "igual",
      dados: { descricao: "Refrigerada", linkPop: "https://drive.google.com/pop" },
    });
  });

  it("célula vazia de POP remove o link; de descrição, limpa a descrição", () => {
    const plano = planejarImportacaoEquipamentos(
      [
        ["Nome", "Descrição", "POP"],
        ["centrifuga", "", ""],
      ],
      [centrifuga],
    );
    const linha = plano.ok ? plano.linhas[0]! : null;
    expect(linha).toMatchObject({ situacao: "atualizar", mudancas: ["nome", "descricao", "pop"] });
    expect(linha?.dados).not.toHaveProperty("linkPop");
  });

  it.each([
    "javascript:alert(1)",
    "data:text/html,<script>",
    "ftp://x.org/pop",
    "drive.google.com/pop",
    "file:///C:/pop.pdf",
    "não tem",
  ])("recusa o POP %j", (pop) => {
    const plano = planejarImportacaoEquipamentos(
      [
        ["Nome", "POP"],
        ["Estufa", pop],
      ],
      [],
    );
    expect(situacoes(plano)).toEqual(["pop-invalido"]);
  });

  it("aceita POP http e https, com espaços nas pontas", () => {
    const plano = planejarImportacaoEquipamentos(
      [
        ["Nome", "POP"],
        ["A", "  http://intranet.ufv.br/pop  "],
        ["B", "HTTPS://X.ORG/POP"],
      ],
      [],
    );
    expect(situacoes(plano)).toEqual(["novo", "novo"]);
  });

  it("recusa linha sem nome e nome repetido (sem acento ou caixa)", () => {
    const plano = planejarImportacaoEquipamentos(
      [
        ["Nome", "Descrição"],
        ["", "sem nome"],
        ["Centrífuga", "a"],
        ["CENTRIFUGA", "b"],
        ["'=1+1", "fórmula"],
      ],
      [],
    );
    expect(plano.ok && plano.linhas.map((l) => [l.linha, l.erro ?? l.situacao, l.nome])).toEqual([
      [2, "sem-nome", ""],
      [3, "novo", "Centrífuga"],
      [4, "repetido", "CENTRIFUGA"],
      [5, "novo", "=1+1"],
    ]);
  });

  it("recusa arquivo vazio ou sem coluna de nome", () => {
    expect(planejarImportacaoEquipamentos([["Nome"]], [])).toEqual({ ok: false, erro: "vazio" });
    expect(planejarImportacaoEquipamentos([["Descrição"], ["x"]], [])).toEqual({
      ok: false,
      erro: "sem-coluna-nome",
    });
  });
});
