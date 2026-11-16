import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  type DocumentData,
  type Firestore,
} from "firebase/firestore";
import { escutarConfirmado } from "@/repositories/firestore/escuta";
import { FirebaseError } from "firebase/app";

import { FirebaseNaoConfiguradoError, db, firebaseConfigurado } from "@/lib/firebase";
import { COLECOES } from "@/lib/collections";
import { desfazerTrocaDoAndroid, type ConfiguracaoDocumentos } from "@/models/documentos";
import type { ConfiguracaoRepository } from "@/repositories/configuracao.repository";
import type { AoFalhar, AoReceber, CancelarEscuta } from "@/repositories/tipos";

/** ID fixo do documento, no mesmo padrão de `configuracoes/documentos`. */
const DOC_CHECKLIST = "checklist";
const DOC_DOCUMENTOS = "documentos";
/** Documento NOVO da versão web: módulos ocultos pelo Coordenador. */
const DOC_MODULOS = "modulos";

/**
 * Leitura recusada pelas regras conta como "documento inexistente". Enquanto a
 * regra de `configuracoes/checklist` não estiver publicada (ver
 * `docs/REGRAS_PENDENTES.md`), a web mostra a lista provisória em vez de um
 * erro. A lista não é sigilosa, então não há o que proteger.
 */
function semPermissao(e: unknown): boolean {
  return e instanceof FirebaseError && e.code === "permission-denied";
}

/**
 * CAMADA DE ACESSO A DADOS — implementação Firestore do
 * {@link ConfiguracaoRepository}. O documento `configuracoes/checklist` é NOVO
 * da versão web; o Android não o conhece.
 */
export class ConfiguracaoRepositoryFirestore implements ConfiguracaoRepository {
  constructor(private readonly firestore: Firestore = db) {}

  private get refChecklist() {
    if (!firebaseConfigurado()) throw new FirebaseNaoConfiguradoError();
    return doc(this.firestore, COLECOES.CONFIGURACOES, DOC_CHECKLIST);
  }

  /** Só aceita lista de textos; qualquer outra coisa conta como "sem lista". */
  private mapear(dados: DocumentData | undefined): string[] | null {
    const itens = dados?.["itens"];
    if (!Array.isArray(itens)) return null;
    return itens.filter((i): i is string => typeof i === "string");
  }

  escutarChecklist(aoReceber: AoReceber<string[] | null>, aoFalhar: AoFalhar): CancelarEscuta {
    return escutarConfirmado(
      this.refChecklist,
      (snap) => aoReceber(this.mapear(snap.data())),
      (e) => (semPermissao(e) ? aoReceber(null) : aoFalhar(e)),
    );
  }

  async obterChecklist(): Promise<string[] | null> {
    try {
      const snap = await getDoc(this.refChecklist);
      return this.mapear(snap.data());
    } catch (e) {
      if (semPermissao(e)) return null;
      throw e;
    }
  }

  async salvarChecklist(itens: string[], atualizadoPorId: string): Promise<void> {
    await setDoc(this.refChecklist, {
      itens,
      atualizadoEm: serverTimestamp(),
      atualizadoPorId,
    });
  }

  private get refDocumentos() {
    if (!firebaseConfigurado()) throw new FirebaseNaoConfiguradoError();
    return doc(this.firestore, COLECOES.CONFIGURACOES, DOC_DOCUMENTOS);
  }

  escutarDocumentos(
    aoReceber: AoReceber<ConfiguracaoDocumentos | null>,
    aoFalhar: AoFalhar,
  ): CancelarEscuta {
    const texto = (valor: unknown) => (typeof valor === "string" ? valor : "");
    return escutarConfirmado(
      this.refDocumentos,
      (snap) => {
        const dados = snap.data();
        aoReceber(
          dados
            ? // O Android grava estes campos trocados; ver desfazerTrocaDoAndroid.
              desfazerTrocaDoAndroid({
                urlPastaGoogleDrive: texto(dados["urlPastaGoogleDrive"]),
                instrucoes: texto(dados["instrucoes"]),
                ultimaAtualizacao: texto(dados["ultimaAtualizacao"]),
                atualizadoPor: texto(dados["atualizadoPor"]),
              })
            : null,
        );
      },
      aoFalhar,
    );
  }

  async salvarDocumentos(configuracao: ConfiguracaoDocumentos): Promise<void> {
    // Strings, como o Android grava: ele lê `ultimaAtualizacao` para exibir.
    await setDoc(this.refDocumentos, { ...configuracao });
  }

  private get refModulos() {
    if (!firebaseConfigurado()) throw new FirebaseNaoConfiguradoError();
    return doc(this.firestore, COLECOES.CONFIGURACOES, DOC_MODULOS);
  }

  escutarModulosOcultos(aoReceber: AoReceber<string[]>, aoFalhar: AoFalhar): CancelarEscuta {
    return escutarConfirmado(
      this.refModulos,
      (snap) => {
        const ocultos = snap.data()?.["ocultos"];
        aoReceber(
          Array.isArray(ocultos) ? ocultos.filter((c): c is string => typeof c === "string") : [],
        );
      },
      // Sem a regra publicada, nada fica oculto — o menu não pode sumir por erro.
      (e) => (semPermissao(e) ? aoReceber([]) : aoFalhar(e)),
    );
  }

  async salvarModulosOcultos(chaves: string[], atualizadoPorId: string): Promise<void> {
    await setDoc(this.refModulos, {
      ocultos: chaves,
      atualizadoEm: serverTimestamp(),
      atualizadoPorId,
    });
  }
}
