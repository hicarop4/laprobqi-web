import type { RegistroUso } from "@/models/registro-uso";
import type { Reserva } from "@/models/reserva";

/**
 * CAMADA DE ACESSO A DADOS — uso efetivo dos equipamentos (RF-09).
 *
 * Iniciar e encerrar um uso mexem em três documentos — o registro de uso, a
 * reserva e o equipamento — que precisam mudar juntos: um equipamento "Em uso"
 * sem registro aberto, ou o contrário, ficaria preso. Por isso cada operação
 * é uma escrita única (batch), e as regras conferem o conjunto.
 */
export interface UsoEquipamentoRepository {
  /** Registro EM_ANDAMENTO do usuário para a reserva, se houver. */
  buscarUsoAberto(usuarioId: string, reservaId: string): Promise<RegistroUso | null>;

  /** Registro de uso atual gravado no equipamento (`usoAtualId`), se houver. */
  obterUsoAtualDoEquipamento(equipamentoId: string): Promise<string | null>;

  /**
   * Abre o registro de uso. Com `marcarEquipamento`, o equipamento passa a
   * "Em uso" apontando para o registro.
   */
  iniciarUso(reserva: Reserva, inicio: Date, marcarEquipamento: boolean): Promise<RegistroUso>;

  /**
   * Encerra o registro aberto e finaliza a reserva. Com `liberarEquipamento`,
   * o equipamento volta a "Disponível".
   */
  encerrarUso(registro: RegistroUso, fim: Date, liberarEquipamento: boolean): Promise<void>;

  /**
   * Para uma reserva cujo horário já passou sem que o uso tenha sido aberto
   * (ninguém abriu o sistema no período): grava o registro já finalizado e
   * finaliza a reserva, sem tocar no equipamento.
   */
  registrarUsoConcluido(reserva: Reserva, fim: Date): Promise<void>;
}
