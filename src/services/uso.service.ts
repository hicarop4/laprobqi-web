import { repositorios } from "@/repositories";
import { StatusLogReserva } from "@/models/log-reserva";
import { StatusReserva, segmentosDe, situacaoNoMomento, type Reserva } from "@/models/reserva";
import type { Usuario } from "@/models/usuario";
import type { EquipamentoRepository } from "@/repositories/equipamento.repository";
import type { LogReservaRepository } from "@/repositories/log-reserva.repository";
import type { ReservaRepository } from "@/repositories/reserva.repository";
import type { UsoEquipamentoRepository } from "@/repositories/uso-equipamento.repository";

/** Finalizar uso de reserva que ainda não começou ou já foi encerrada. */
export class UsoNaoIniciadoError extends Error {
  constructor() {
    super("O horário desta reserva não está em andamento.");
    this.name = "UsoNaoIniciadoError";
  }
}

/** Resultado da reconciliação, para a tela avisar se algo falhou. */
export interface ResultadoReconciliacao {
  iniciados: number;
  encerrados: number;
  falhas: number;
}

/**
 * CAMADA DE LÓGICA DE NEGÓCIO do uso efetivo dos equipamentos (RF-09; caso de
 * uso Reservar equipamento, fluxo C).
 *
 * Sem servidor próprio (decisão do projeto: plano Spark do Firebase, sem Cloud
 * Functions), quem inicia e encerra os usos é o navegador do dono da reserva:
 * a {@link reconciliar} roda quando ele está com o sistema aberto e ajusta o
 * que o relógio exige — abre o uso das reservas que começaram e fecha o das
 * que terminaram. Se ele não abrir o sistema no período, o registro é gravado
 * já encerrado na próxima vez.
 *
 * Numa reserva de vários dias, cada dia é um documento (ver
 * `models/reserva.ts`) e ganha o próprio registro de uso: à meia-noite, o uso
 * do dia que acabou é encerrado e o do dia seguinte, aberto.
 */
export class UsoService {
  constructor(
    private readonly reservas: Pick<
      ReservaRepository,
      "buscarAtivasDoUsuario" | "cancelar"
    > = repositorios.reservas,
    private readonly usos: UsoEquipamentoRepository = repositorios.usos,
    private readonly equipamentos: Pick<EquipamentoRepository, "obterEquipamento"> = repositorios.equipamentos,
    private readonly logs: Pick<LogReservaRepository, "registrar"> = repositorios.logsReservas,
  ) {}

  /**
   * Abre e fecha os usos das reservas ativas do usuário conforme o horário.
   * Cada reserva é tratada à parte: a falha de uma não impede as outras.
   */
  async reconciliar(usuario: Usuario, agora: Date = new Date()): Promise<ResultadoReconciliacao> {
    const resultado: ResultadoReconciliacao = { iniciados: 0, encerrados: 0, falhas: 0 };
    for (const reserva of await this.reservas.buscarAtivasDoUsuario(usuario.id)) {
      try {
        const situacao = situacaoNoMomento(reserva, agora);
        if (situacao === "em-andamento") {
          if (await this.iniciarSeNecessario(reserva)) resultado.iniciados++;
        } else if (situacao === "encerrada") {
          await this.encerrar(usuario, reserva, reserva.horaFim);
          resultado.encerrados++;
        }
      } catch (e) {
        console.error(`Falha ao ajustar o uso da reserva ${reserva.id}:`, e);
        resultado.falhas++;
      }
    }
    return resultado;
  }

  /**
   * Encerra o uso antes do fim do horário, por ação do usuário (RF-09: "o
   * usuário finaliza o uso por ação explícita"). O equipamento volta a ficar
   * disponível na hora. `reserva` é a reserva agrupada: numa de vários dias,
   * o dia atual é encerrado e os dias seguintes, cancelados.
   *
   * @throws {UsoNaoIniciadoError}
   */
  async finalizar(usuario: Usuario, reserva: Reserva, agora: Date = new Date()): Promise<void> {
    if (situacaoNoMomento(reserva, agora) !== "em-andamento") throw new UsoNaoIniciadoError();
    const ativos = segmentosDe(reserva).filter((s) => s.status === StatusReserva.ATIVA);
    const atual = ativos.find((s) => situacaoNoMomento(s, agora) === "em-andamento");
    if (atual) await this.encerrar(usuario, atual, agora);
    // Dias que já passaram, mas seguem ativos, ficam para a reconciliação.
    const seguintes = ativos.filter((s) => situacaoNoMomento(s, agora) === "futura");
    await Promise.all(seguintes.map((s) => this.reservas.cancelar(s.id!)));
  }

  /** Abre o registro de uso se ainda não houver um. Devolve se abriu. */
  private async iniciarSeNecessario(reserva: Reserva): Promise<boolean> {
    if (await this.usos.buscarUsoAberto(reserva.usuarioId, reserva.id!)) return false;
    // Em manutenção, o uso é registrado, mas o status do equipamento fica
    // como o Coordenador deixou.
    const equipamento = await this.equipamentos.obterEquipamento(reserva.equipamentoId);
    const marcar = Boolean(equipamento && !equipamento.emManutencao);
    await this.usos.iniciarUso(reserva, reserva.horaInicio, marcar);
    return true;
  }

  /**
   * Fecha o uso (aberto ou não) e finaliza a reserva. O equipamento só é
   * liberado se ainda estiver marcado com ESTE uso — se outro uso já o
   * ocupou, mexer nele apagaria o uso alheio.
   */
  private async encerrar(usuario: Usuario, reserva: Reserva, fim: Date): Promise<void> {
    const aberto = await this.usos.buscarUsoAberto(reserva.usuarioId, reserva.id!);
    if (aberto) {
      const usoAtual = await this.usos.obterUsoAtualDoEquipamento(reserva.equipamentoId);
      await this.usos.encerrarUso(aberto, fim, usoAtual === aberto.id);
    } else {
      await this.usos.registrarUsoConcluido(reserva, fim);
    }
    await this.logs
      .registrar({
        equipamentoId: reserva.equipamentoId,
        equipamentoNome: reserva.equipamentoNome,
        usuarioId: usuario.id,
        usuarioNome: usuario.nome,
        usuarioEmail: usuario.email,
        dataHoraInicio: reserva.horaInicio,
        dataHoraFim: fim,
        status: StatusLogReserva.CONCLUIDA,
        observacao: "Uso encerrado",
      })
      .catch((e: unknown) => console.error("Falha ao registrar o log do uso:", e));
  }
}

export const usoService = new UsoService();
