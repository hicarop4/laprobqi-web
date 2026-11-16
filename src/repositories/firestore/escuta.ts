import {
  onSnapshot,
  type DocumentData,
  type DocumentReference,
  type DocumentSnapshot,
  type FirestoreError,
  type Query,
  type QuerySnapshot,
  type Unsubscribe,
} from "firebase/firestore";

/**
 * Escuta em tempo real (RNF-05) que só entrega dados confirmados pelo
 * servidor na primeira vez.
 *
 * Com o cache local do Firestore ligado (ver `lib/firebase.ts`), o
 * `onSnapshot` entrega primeiro o que está guardado no navegador — que pode
 * estar desatualizado ou incompleto — e logo depois a resposta do servidor.
 * Na tela, isso aparecia como um conteúdo velho piscando antes do correto.
 * Aqui, os retratos vindos só do cache são ignorados até o primeiro retrato
 * do servidor chegar; até lá a tela continua no esqueleto de carregamento.
 * Depois disso tudo é entregue, inclusive as gravações locais ainda não
 * confirmadas (que já refletem o que o próprio usuário acabou de fazer).
 *
 * `includeMetadataChanges` é o que faz chegar o aviso "agora veio do
 * servidor" mesmo quando os dados não mudaram em relação ao cache.
 *
 * Sem internet o servidor nunca responde, e a tela ficaria no esqueleto para
 * sempre. Por isso, com o navegador offline — ao abrir a página ou se a
 * conexão cair antes da resposta —, o cache é entregue: é o melhor dado que
 * existe naquele momento, e a resposta do servidor o substitui quando a
 * conexão voltar.
 */
export function escutarConfirmado<T = DocumentData>(
  alvo: Query<T>,
  aoReceber: (retrato: QuerySnapshot<T>) => void,
  aoFalhar: (erro: FirestoreError) => void,
): Unsubscribe;
export function escutarConfirmado<T = DocumentData>(
  alvo: DocumentReference<T>,
  aoReceber: (retrato: DocumentSnapshot<T>) => void,
  aoFalhar: (erro: FirestoreError) => void,
): Unsubscribe;
export function escutarConfirmado<T>(
  alvo: Query<T> | DocumentReference<T>,
  aoReceber: ((retrato: QuerySnapshot<T>) => void) | ((retrato: DocumentSnapshot<T>) => void),
  aoFalhar: (erro: FirestoreError) => void,
): Unsubscribe {
  let confirmado = false;
  /** Último retrato do cache segurado, entregue se a conexão cair. */
  let segurado: (() => void) | null = null;

  function soConfirmados<R extends { metadata: { fromCache: boolean } }>(entregar: (retrato: R) => void) {
    return (retrato: R) => {
      if (retrato.metadata.fromCache && !confirmado && !estaOffline()) {
        segurado = () => entregar(retrato);
        return;
      }
      confirmado = true;
      segurado = null;
      entregar(retrato);
    };
  }

  function aoFicarOffline() {
    if (confirmado || !segurado) return;
    const entregar = segurado;
    confirmado = true;
    segurado = null;
    entregar();
  }

  const opcoes = { includeMetadataChanges: true };
  const cancelar =
    alvo.type === "document"
      ? onSnapshot(alvo, opcoes, soConfirmados(aoReceber as (retrato: DocumentSnapshot<T>) => void), aoFalhar)
      : onSnapshot(alvo, opcoes, soConfirmados(aoReceber as (retrato: QuerySnapshot<T>) => void), aoFalhar);

  if (typeof window === "undefined") return cancelar;
  window.addEventListener("offline", aoFicarOffline);
  return () => {
    window.removeEventListener("offline", aoFicarOffline);
    cancelar();
  };
}

/** `navigator.onLine` falso: o navegador sabe que está sem rede. */
function estaOffline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}
