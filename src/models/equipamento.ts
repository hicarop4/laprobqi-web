/**
 * CAMADA DE DOMÍNIO — entidade Equipamento (coleção Firestore `equipamentos`).
 * Espelha o modelo `Equipamento` e o enum `StatusEquipamento` do app Android.
 */

import { dataNoLaboratorio } from "@/models/fuso-laboratorio";
import { StatusReserva, haConflito, type Periodo, type Reserva } from "@/models/reserva";

/** Status de um equipamento. Persistido no Firestore como string. */
export enum StatusEquipamento {
  DISPONIVEL = "DISPONIVEL",
  RESERVADO = "RESERVADO",
  EM_USO = "EM_USO",
}

export interface Equipamento {
  /** ID do documento no Firestore. Ausente antes da persistência. */
  id?: string;
  nome: string;
  descricao: string;
  status: StatusEquipamento;
  /** Bloqueado para manutenção pelo Coordenador (RF-10). */
  emManutencao: boolean;
  /** Link para o POP específico do equipamento (RF-10). */
  linkPop?: string;
  /**
   * Registro de uso que colocou o equipamento EM_USO (RF-09). Campo NOVO da
   * web: é o que as regras conferem para deixar o próprio usuário — e só ele —
   * mudar o status ao iniciar e encerrar o uso. O Android não o grava.
   */
  usoAtualId?: string;
  /** Data de criação, em ISO (no banco é Timestamp). */
  dataCriacao?: string;
}

/** Dados que o Coordenador informa ao cadastrar ou editar (RF-10). */
export type DadosEquipamento = Pick<Equipamento, "nome" | "descricao"> &
  Partial<Pick<Equipamento, "linkPop">>;

/** Mantido para quem só cadastra. */
export type NovoEquipamento = DadosEquipamento;

/**
 * Status mostrado na interface (RF-06). Diferente do gravado: o status do
 * banco não muda a cada reserva — senão o app Android, que só deixa reservar
 * equipamentos "Disponíveis", impediria outros horários do mesmo equipamento.
 * Por isso "Reservado" e "Em uso" são calculados a partir das reservas.
 */
export type StatusExibido = "DISPONIVEL" | "RESERVADO" | "EM_USO" | "MANUTENCAO";

const STATUS_EXIBIDOS: readonly string[] = ["DISPONIVEL", "RESERVADO", "EM_USO", "MANUTENCAO"];

/** Valida um status vindo de fora (ex.: `?status=` na URL). */
export function ehStatusExibido(valor: string): valor is StatusExibido {
  return STATUS_EXIBIDOS.includes(valor);
}

/** Reservas ativas do equipamento, na ordem de início. */
function reservasAtivasDo(equipamento: Equipamento, reservas: Reserva[]): Reserva[] {
  return reservas
    .filter((r) => r.equipamentoId === equipamento.id && r.status === StatusReserva.ATIVA)
    .sort((a, b) => a.horaInicio.getTime() - b.horaInicio.getTime());
}

/**
 * Status do equipamento agora:
 * - em manutenção vence tudo (RF-10);
 * - uma reserva ativa em andamento significa "Em uso" (RF-09);
 * - "Em uso" gravado pelo Android, sem vínculo com registro da web, é respeitado;
 * - uma reserva que ainda começa hoje significa "Reservado";
 * - "Reservado" gravado pelo Android é respeitado; o resto é "Disponível".
 */
export function statusExibido(
  equipamento: Equipamento,
  reservas: Reserva[],
  agora: Date = new Date(),
): StatusExibido {
  if (equipamento.emManutencao) return "MANUTENCAO";
  const ativas = reservasAtivasDo(equipamento, reservas);
  const t = agora.getTime();
  if (ativas.some((r) => r.horaInicio.getTime() <= t && t < r.horaFim.getTime())) return "EM_USO";
  if (equipamento.status === StatusEquipamento.EM_USO && !equipamento.usoAtualId) return "EM_USO";
  const hoje = dataNoLaboratorio(agora);
  if (ativas.some((r) => r.horaInicio.getTime() > t && dataNoLaboratorio(r.horaInicio) === hoje)) {
    return "RESERVADO";
  }
  if (equipamento.status === StatusEquipamento.RESERVADO) return "RESERVADO";
  return "DISPONIVEL";
}

/** Próxima reserva ativa que ainda não terminou, se houver. */
export function proximaReserva(
  equipamento: Equipamento,
  reservas: Reserva[],
  agora: Date = new Date(),
): Reserva | undefined {
  return reservasAtivasDo(equipamento, reservas).find((r) => r.horaFim.getTime() > agora.getTime());
}

/**
 * Busca avançada por período (RF-06; caso de uso Reservar equipamento, passo
 * 2): o equipamento está livre se não está em manutenção e nenhuma reserva
 * ativa se sobrepõe ao período.
 */
export function disponivelNoPeriodo(
  equipamento: Equipamento,
  reservas: Reserva[],
  periodo: Periodo,
): boolean {
  if (equipamento.emManutencao) return false;
  return !reservasAtivasDo(equipamento, reservas).some((r) =>
    haConflito(periodo.inicio, periodo.fim, r.horaInicio, r.horaFim),
  );
}

/**
 * Filtra pelo nome, sem diferenciar maiúsculas nem acentos (RF-06). O Firestore
 * não faz busca textual parcial; com o volume de equipamentos de um laboratório
 * a filtragem em memória é suficiente e dispensa um serviço de busca.
 */
export function filtrarPorNome(equipamentos: Equipamento[], termo: string): Equipamento[] {
  const normalizar = (texto: string) =>
    texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const busca = normalizar(termo.trim());
  if (!busca) return equipamentos;
  return equipamentos.filter((e) => normalizar(e.nome).includes(busca));
}
