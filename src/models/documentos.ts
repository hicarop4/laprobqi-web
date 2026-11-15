/**
 * CAMADA DE DOMÍNIO — pasta de documentos técnicos (`configuracoes/documentos`,
 * RF-16): o link da pasta do Google Drive com POPs e manuais, igual para
 * todos os membros. Mesmo documento e mesmos campos do app Android
 * (`ConfigurarDocumentosActivity`).
 */

import { dataNoLaboratorio, horaNoLaboratorio } from "@/models/fuso-laboratorio";

export interface ConfiguracaoDocumentos {
  urlPastaGoogleDrive: string;
  /** Texto livre exibido abaixo do link. */
  instrucoes: string;
  /** `dd/MM/yyyy HH:mm`, como o Android grava e exibe. */
  ultimaAtualizacao: string;
  /** E-mail de quem salvou por último. */
  atualizadoPor: string;
}

/** `dd/MM/yyyy HH:mm` no horário do laboratório — o formato do Android. */
export function dataHoraDoAndroid(instante: Date): string {
  const [ano, mes, dia] = dataNoLaboratorio(instante).split("-");
  return `${dia}/${mes}/${ano} ${horaNoLaboratorio(instante)}`;
}
