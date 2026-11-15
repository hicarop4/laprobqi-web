import { repositorios } from "@/repositories";
import type { DadosEquipamento, Equipamento } from "@/models/equipamento";
import { agruparReservas } from "@/models/reserva";
import { urlExternaSegura } from "@/lib/url-segura";
import type { EquipamentoRepository } from "@/repositories/equipamento.repository";
import type { LinhaPlano } from "@/models/importacao";
import type { ResultadoImportacao } from "@/services/produto.service";
import type { ReservaRepository } from "@/repositories/reserva.repository";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

export type MotivoEquipamentoInvalido = "nome-vazio" | "pop-invalido";

/** Dados recusados no cadastro ou na edição (RF-10; caso de uso, fluxo 3a). */
export class EquipamentoInvalidoError extends Error {
  constructor(readonly motivo: MotivoEquipamentoInvalido) {
    super(`Equipamento inválido: ${motivo}.`);
    this.name = "EquipamentoInvalidoError";
  }
}

/**
 * Exclusão de equipamento com reservas ativas, sem confirmação (caso de uso
 * Gerenciar equipamentos, fluxo 2a). `quantidade` vai para a mensagem.
 */
export class EquipamentoComReservasError extends Error {
  constructor(readonly quantidade: number) {
    super(`O equipamento tem ${quantidade} reserva(s) ativa(s).`);
    this.name = "EquipamentoComReservasError";
  }
}

/**
 * Nome obrigatório e POP, se informado, só como link http(s) — o link vira
 * `href` para todos os membros (ver `url-segura.ts`).
 */
function validar(dados: DadosEquipamento): DadosEquipamento {
  const nome = dados.nome.trim();
  if (!nome) throw new EquipamentoInvalidoError("nome-vazio");
  const linkBruto = dados.linkPop?.trim() ?? "";
  const linkPop = linkBruto ? urlExternaSegura(linkBruto) : undefined;
  if (linkBruto && !linkPop) throw new EquipamentoInvalidoError("pop-invalido");
  return { nome, descricao: dados.descricao.trim(), ...(linkPop && { linkPop }) };
}

/**
 * CAMADA DE LÓGICA DE NEGÓCIO de equipamentos. Centraliza as regras do
 * laboratório (validações, transições de status) e orquestra o repositório.
 * A apresentação fala com o service; o service fala com o repositório. Assim a
 * UI nunca acessa o Firestore diretamente, e as regras ficam testáveis
 * isoladamente.
 */
export class EquipamentoService {
  constructor(
    private readonly repo: EquipamentoRepository = repositorios.equipamentos,
    private readonly reservas: Pick<
      ReservaRepository,
      "buscarAtivasDoEquipamento" | "cancelar"
    > = repositorios.reservas,
  ) {}

  /**
   * Lista sempre atualizada, para telas que refletem mudanças na hora (RNF-05).
   * Arrow function para poder ser passada direto ao `useTempoReal`, sem
   * perder o `this`.
   */
  escutar = (aoReceber: AoReceber<Equipamento[]>, aoFalhar: AoFalhar): CancelarEscuta =>
    this.repo.escutarTodosEquipamentos(aoReceber, aoFalhar);

  /** Um equipamento, a cada alteração; `null` se foi excluído. */
  escutarUm(
    id: string,
    aoReceber: AoReceber<Equipamento | null>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta {
    return this.repo.escutarEquipamento(id, aoReceber, aoFalhar);
  }

  /**
   * Cadastra um novo equipamento, já disponível (RF-10).
   *
   * @throws {EquipamentoInvalidoError}
   */
  async cadastrar(dados: DadosEquipamento): Promise<Equipamento> {
    return this.repo.criarEquipamento(validar(dados));
  }

  /**
   * Edita nome, descrição e POP (RF-10).
   *
   * @throws {EquipamentoInvalidoError}
   */
  async editar(id: string, dados: DadosEquipamento): Promise<void> {
    await this.repo.atualizarDados(id, validar(dados));
  }

  /**
   * Grava as linhas válidas de uma importação por CSV (ver
   * `models/importacao.ts`), uma a uma; as que falharem ficam no resultado.
   */
  async importar(linhas: LinhaPlano<DadosEquipamento>[]): Promise<ResultadoImportacao> {
    const resultado: ResultadoImportacao = { gravados: 0, falhas: [] };
    for (const linha of linhas) {
      if (!linha.dados || (linha.situacao !== "novo" && linha.situacao !== "atualizar")) continue;
      try {
        if (linha.situacao === "novo") await this.cadastrar(linha.dados);
        else await this.editar(linha.alvoId!, linha.dados);
        resultado.gravados++;
      } catch {
        resultado.falhas.push({ linha: linha.linha, nome: linha.nome });
      }
    }
    return resultado;
  }

  /** Coloca/retira o equipamento de manutenção (RF-10, exclusivo do Coordenador). */
  alternarManutencao(id: string, emManutencao: boolean): Promise<void> {
    return this.repo.bloquearParaManutencao(id, emManutencao);
  }

  /** Reservas ativas que ainda não terminaram — o que a exclusão afetaria. */
  private async pendentes(id: string, agora: Date) {
    const ativas = await this.reservas.buscarAtivasDoEquipamento(id);
    return ativas.filter((r) => r.horaFim.getTime() > agora.getTime());
  }

  /**
   * Exclui o equipamento (RF-10). Com reservas pendentes, só exclui se
   * `confirmado` — o caso de uso pede alerta e confirmação antes. Confirmada,
   * as reservas pendentes são canceladas: sem o equipamento, elas não valem.
   *
   * @throws {EquipamentoComReservasError}
   */
  async excluir(id: string, confirmado: boolean, agora: Date = new Date()): Promise<void> {
    const pendentes = await this.pendentes(id, agora);
    if (pendentes.length > 0 && !confirmado) {
      // Uma reserva de vários dias conta uma vez, não um por dia.
      throw new EquipamentoComReservasError(agruparReservas(pendentes).length);
    }
    await Promise.all(pendentes.map((r) => this.reservas.cancelar(r.id!)));
    await this.repo.excluirEquipamento(id);
  }
}

/** Instância padrão pronta para uso na camada de apresentação. */
export const equipamentoService = new EquipamentoService();
