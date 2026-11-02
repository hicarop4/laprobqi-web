import type { PresencaLab } from "@/models/presenca";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/**
 * CAMADA DE ACESSO A DADOS — presenças do laboratório (`presencas_lab`), só
 * leitura. Quem grava é o app Android, no check-in e no check-out; a web usa
 * os registros no relatório do Coordenador (RF-14).
 */
export interface PresencaRepository {
  /**
   * Presenças com entrada entre os dias `inicio` e `fim` (`yyyy-MM-dd`,
   * inclusive), a cada alteração (RNF-06). As datas são strings no banco, e a
   * comparação de `yyyy-MM-dd` como texto segue a ordem do calendário.
   */
  escutarPorPeriodo(
    inicio: string,
    fim: string,
    aoReceber: AoReceber<PresencaLab[]>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta;
}
