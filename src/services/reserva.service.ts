import { repositorios } from "@/repositories";
import type { Equipamento } from "@/models/equipamento";
import { StatusLogReserva } from "@/models/log-reserva";
import {
  agruparReservas,
  dividirPorDia,
  podeAlterar,
  reservasConflitantes,
  situacaoNoMomento,
  validarPeriodo,
  type MotivoPeriodoInvalido,
  type Periodo,
  type Reserva,
} from "@/models/reserva";
import { isCoordenador, type Usuario } from "@/models/usuario";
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

/**
 * Já existe reserva ativa no período (RF-07; caso de uso, fluxo 5a).
 * `conflitos` vêm agrupados: uma reserva de vários dias aparece inteira.
 */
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

/**
 * Reserva que já começou. Nem o Coordenador a altera ou cancela: o uso do
 * equipamento já foi aberto, e cancelar deixaria o registro de uso aberto e o
 * equipamento preso em "Em uso". O dono encerra pela tela do equipamento.
 */
export class ReservaIniciadaError extends Error {
  constructor() {
    super("A reserva já começou e não pode mais ser alterada nem cancelada.");
    this.name = "ReservaIniciadaError";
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
    private readonly logs: Pick<LogReservaRepository, "registrar"> = repositorios.logsReservas,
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
    /** Membro dono da reserva, quando o Coordenador reserva em nome de alguém. */
    para?: Pick<Usuario, "id" | "nome">,
  ): Promise<Reserva> {
    const dono = para ?? usuario;
    if (dono.id !== usuario.id && !isCoordenador(usuario)) throw new ReservaDeOutroUsuarioError();
    const motivo = validarPeriodo(periodo, agora);
    if (motivo) throw new PeriodoReservaInvalidoError(motivo);
    if (equipamento.emManutencao) throw new EquipamentoEmManutencaoError();

    const conflitos = reservasConflitantes(
      periodo,
      await this.reservas.buscarAtivasDoEquipamento(equipamento.id!),
    );
    if (conflitos.length > 0) throw new ConflitoReservaError(agruparReservas(conflitos));

    const reserva = await this.reservas.criar({
      equipamentoId: equipamento.id!,
      equipamentoNome: equipamento.nome,
      usuarioId: dono.id,
      usuarioNome: dono.nome,
      periodo,
    });
    await this.registrarLog(
      usuario,
      reserva,
      periodo,
      StatusLogReserva.ATIVA,
      dono.id === usuario.id
        ? "Reserva criada"
        : `Reserva criada pelo Coordenador para ${dono.nome}`,
    );
    return reserva;
  }

  /**
   * Altera o horário de uma reserva própria (RF-08): só com mais de 2 h para
   * o início original, e sem conflitar com as outras reservas do equipamento.
   * `reserva` é a reserva agrupada (`agruparReservas`).
   *
   * Uma reserva de um dia que continua num dia só é alterada no mesmo
   * documento, como no Android. As demais são substituídas: os dias antigos
   * são cancelados e os novos gravados na mesma escrita.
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
    if (conflitos.length > 0) throw new ConflitoReservaError(agruparReservas(conflitos));

    if (!reserva.grupoId && dividirPorDia(periodo).length === 1) {
      await this.reservas.alterarPeriodo(reserva.id!, periodo);
    } else {
      await this.reservas.substituir(reserva, {
        equipamentoId: reserva.equipamentoId,
        equipamentoNome: reserva.equipamentoNome,
        usuarioId: reserva.usuarioId,
        // Quando o próprio dono altera, vai o nome atual do perfil, não o
        // gravado na reserva antiga: as regras exigem o nome do perfil, e o
        // Coordenador pode tê-lo corrigido depois. O Coordenador, ao alterar a
        // reserva de um membro, mantém o nome do membro.
        usuarioNome: reserva.usuarioId === usuario.id ? usuario.nome : reserva.usuarioNome,
        periodo,
      });
    }
    await this.registrarLog(usuario, reserva, periodo, StatusLogReserva.ATIVA, "Horário alterado");
  }

  /**
   * Cancela uma reserva própria (RF-08), com 2 h de antecedência — todos os
   * dias dela, se for de vários dias. O horário volta a ficar livre na hora
   * para os outros (RNF-05).
   *
   * @throws {ReservaDeOutroUsuarioError} | {ForaDoPrazoError}
   */
  async cancelar(usuario: Usuario, reserva: Reserva, agora: Date = new Date()): Promise<void> {
    this.conferirDono(usuario, reserva, agora);
    await this.reservas.cancelarReserva(reserva);
    await this.registrarLog(
      usuario,
      reserva,
      { inicio: reserva.horaInicio, fim: reserva.horaFim },
      StatusLogReserva.CANCELADA,
      "",
      {
        dataHoraCancelamento: agora,
        motivoCancelamento:
          reserva.usuarioId === usuario.id
            ? "Cancelada pelo usuário"
            : "Cancelada pelo Coordenador",
      },
    );
  }

  /**
   * O Coordenador gerencia as reservas de todos, sem o prazo de 2 h (as
   * regras do Firestore também o deixam alterar qualquer reserva), desde que
   * ainda não tenham começado; o membro só mexe nas próprias, dentro do prazo.
   */
  private conferirDono(usuario: Usuario, reserva: Reserva, agora: Date): void {
    if (isCoordenador(usuario)) {
      if (situacaoNoMomento(reserva, agora) !== "futura") throw new ReservaIniciadaError();
      return;
    }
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
