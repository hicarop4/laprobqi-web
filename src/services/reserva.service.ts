import { repositorios } from "@/repositories";
import type { Equipamento } from "@/models/equipamento";
import { StatusLogReserva } from "@/models/log-reserva";
import {
  podeAlterar,
  reservasConflitantes,
  validarPeriodo,
  type MotivoPeriodoInvalido,
  type Periodo,
  type Reserva,
} from "@/models/reserva";
import type { Usuario } from "@/models/usuario";
import type { LogReservaRepository } from "@/repositories/log-reserva.repository";
import type { ReservaRepository } from "@/repositories/reserva.repository";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/** Período recusado: fim antes do início ou início no passado (RF-07). */
export class PeriodoReservaInvalidoError extends Error {
  constructor(readonly motivo: MotivoPeriodoInvalido) {
    super(`Período de reserva inválido: ${motivo}.`);
    this.name = "PeriodoReservaInvalidoError";
  }
}

/** Já existe reserva ativa no período (RF-07; caso de uso, fluxo 5a). */
export class ConflitoReservaError extends Error {
  constructor(readonly conflitos: Reserva[]) {
    super("Já existe uma reserva para este equipamento no período.");
    this.name = "ConflitoReservaError";
  }
}

/** Equipamento em manutenção não pode ser reservado (RF-10). */
export class EquipamentoEmManutencaoError extends Error {
  constructor() {
    super("Equipamento em manutenção.");
    this.name = "EquipamentoEmManutencaoError";
  }
}

/** Alteração ou cancelamento com menos de 2 h para o início (RF-08). */
export class ForaDoPrazoError extends Error {
  constructor() {
    super("Reservas só podem ser alteradas ou canceladas até 2 horas antes do início.");
    this.name = "ForaDoPrazoError";
  }
}

/** Ação sobre reserva de outra pessoa. As regras recusariam de qualquer forma. */
export class ReservaDeOutroUsuarioError extends Error {
  constructor() {
    super("A reserva pertence a outro usuário.");
    this.name = "ReservaDeOutroUsuarioError";
  }
}

/** Quantos dias para trás a lista "Minhas reservas" alcança. */
export const DIAS_HISTORICO_RESERVAS = 30;

/**
 * CAMADA DE LÓGICA DE NEGÓCIO das reservas (RF-07, RF-08; caso de uso
 * Reservar equipamento). Valida período, manutenção, conflito e prazo antes de
 * gravar, e registra cada evento na auditoria (`logs_reservas`).
 */
export class ReservaService {
  constructor(
    private readonly reservas: ReservaRepository = repositorios.reservas,
    private readonly logs: LogReservaRepository = repositorios.logsReservas,
  ) {}

  /** Reservas ativas de todos que ainda não terminaram (RF-06, RNF-05). */
  escutarAtivas = (aoReceber: AoReceber<Reserva[]>, aoFalhar: AoFalhar): CancelarEscuta =>
    this.reservas.escutarAtivasAPartirDe(new Date(), aoReceber, aoFalhar);

  /** Reservas do usuário: as que não terminaram e as dos últimos 30 dias. */
  escutarMinhas(
    usuarioId: string,
    aoReceber: AoReceber<Reserva[]>,
    aoFalhar: AoFalhar,
    agora: Date = new Date(),
  ): CancelarEscuta {
    const desde = new Date(agora.getTime() - DIAS_HISTORICO_RESERVAS * 24 * 60 * 60 * 1000);
    return this.reservas.escutarDoUsuarioAPartirDe(usuarioId, desde, aoReceber, aoFalhar);
  }

  /**
   * Reserva o equipamento (RF-07). O conflito é conferido no banco, não na
   * tela: outra pessoa pode ter reservado o mesmo horário há instantes,
   * inclusive pelo Android.
   *
   * @throws {PeriodoReservaInvalidoError} | {EquipamentoEmManutencaoError} | {ConflitoReservaError}
   */
  async reservar(
    usuario: Usuario,
    equipamento: Equipamento,
    periodo: Periodo,
    agora: Date = new Date(),
  ): Promise<Reserva> {
    const motivo = validarPeriodo(periodo, agora);
    if (motivo) throw new PeriodoReservaInvalidoError(motivo);
    if (equipamento.emManutencao) throw new EquipamentoEmManutencaoError();

    const conflitos = reservasConflitantes(
      periodo,
      await this.reservas.buscarAtivasDoEquipamento(equipamento.id!),
    );
    if (conflitos.length > 0) throw new ConflitoReservaError(conflitos);

    const reserva = await this.reservas.criar({
      equipamentoId: equipamento.id!,
      equipamentoNome: equipamento.nome,
      usuarioId: usuario.id,
      usuarioNome: usuario.nome,
      periodo,
    });
    await this.registrarLog(usuario, reserva, periodo, StatusLogReserva.ATIVA, "Reserva criada");
    return reserva;
  }

  /**
   * Altera o horário de uma reserva própria (RF-08): só com mais de 2 h para
   * o início original, e sem conflitar com as outras reservas do equipamento.
   *
   * @throws {ReservaDeOutroUsuarioError} | {ForaDoPrazoError} |
   *   {PeriodoReservaInvalidoError} | {ConflitoReservaError}
   */
  async alterar(
    usuario: Usuario,
    reserva: Reserva,
    periodo: Periodo,
    agora: Date = new Date(),
  ): Promise<void> {
    this.conferirDono(usuario, reserva, agora);
    const motivo = validarPeriodo(periodo, agora);
    if (motivo) throw new PeriodoReservaInvalidoError(motivo);

    const conflitos = reservasConflitantes(
      periodo,
      await this.reservas.buscarAtivasDoEquipamento(reserva.equipamentoId),
      reserva.id,
    );
    if (conflitos.length > 0) throw new ConflitoReservaError(conflitos);

    await this.reservas.alterarPeriodo(reserva.id!, periodo);
    await this.registrarLog(usuario, reserva, periodo, StatusLogReserva.ATIVA, "Horário alterado");
  }

  /**
   * Cancela uma reserva própria (RF-08), com 2 h de antecedência. O horário
   * volta a ficar livre na hora para os outros (RNF-05).
   *
   * @throws {ReservaDeOutroUsuarioError} | {ForaDoPrazoError}
   */
  async cancelar(usuario: Usuario, reserva: Reserva, agora: Date = new Date()): Promise<void> {
    this.conferirDono(usuario, reserva, agora);
    await this.reservas.cancelar(reserva.id!);
    await this.registrarLog(
      usuario,
      reserva,
      { inicio: reserva.horaInicio, fim: reserva.horaFim },
      StatusLogReserva.CANCELADA,
      "",
      { dataHoraCancelamento: agora, motivoCancelamento: "Cancelada pelo usuário" },
    );
  }

  private conferirDono(usuario: Usuario, reserva: Reserva, agora: Date): void {
    if (reserva.usuarioId !== usuario.id) throw new ReservaDeOutroUsuarioError();
    if (!podeAlterar(reserva, agora)) throw new ForaDoPrazoError();
  }

  /**
   * A auditoria não pode desfazer a operação principal: se o log falhar, a
   * reserva já gravada continua valendo, e o erro fica só no console.
   */
  private async registrarLog(
    usuario: Usuario,
    reserva: Reserva,
    periodo: Periodo,
    status: StatusLogReserva,
    observacao: string,
    cancelamento: { dataHoraCancelamento?: Date; motivoCancelamento?: string } = {},
  ): Promise<void> {
    await this.logs
      .registrar({
        equipamentoId: reserva.equipamentoId,
        equipamentoNome: reserva.equipamentoNome,
        usuarioId: usuario.id,
        usuarioNome: usuario.nome,
        usuarioEmail: usuario.email,
        dataHoraInicio: periodo.inicio,
        dataHoraFim: periodo.fim,
        status,
        observacao,
        ...cancelamento,
      })
      .catch((e: unknown) => console.error("Falha ao registrar o log da reserva:", e));
  }
}

export const reservaService = new ReservaService();
