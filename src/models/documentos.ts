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

const DATA_HORA_ANDROID = /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/;

/**
 * Desfaz a troca de campos que o app Android grava ao salvar a pasta.
 *
 * Em `ConfigurarDocumentosActivity.executarSalvamento`, o Android chama o
 * construtor `(url, ultimaAtualizacao, atualizadoPor, instrucoes)` com
 * `(url, instrucoes, data, email)`: as instruções vão para
 * `ultimaAtualizacao`, a data para `atualizadoPor` e o e-mail para
 * `instrucoes`. O documento com o bug se reconhece pela data em
 * `atualizadoPor` sem data em `ultimaAtualizacao`; os gravados pela web
 * passam sem mudança.
 */
export function desfazerTrocaDoAndroid(c: ConfiguracaoDocumentos): ConfiguracaoDocumentos {
  if (!DATA_HORA_ANDROID.test(c.atualizadoPor) || DATA_HORA_ANDROID.test(c.ultimaAtualizacao)) return c;
  return {
    urlPastaGoogleDrive: c.urlPastaGoogleDrive,
    instrucoes: c.ultimaAtualizacao,
    ultimaAtualizacao: c.atualizadoPor,
    atualizadoPor: c.instrucoes,
  };
}

/** `dd/MM/yyyy HH:mm` no horário do laboratório — o formato do Android. */
export function dataHoraDoAndroid(instante: Date): string {
  const [ano, mes, dia] = dataNoLaboratorio(instante).split("-");
  return `${dia}/${mes}/${ano} ${horaNoLaboratorio(instante)}`;
}
