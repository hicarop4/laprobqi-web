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
  function soConfirmados<R extends { metadata: { fromCache: boolean } }>(entregar: (retrato: R) => void) {
    return (retrato: R) => {
      if (retrato.metadata.fromCache && !confirmado) return;
      confirmado = true;
      entregar(retrato);
    };
  }
  const opcoes = { includeMetadataChanges: true };
  if (alvo.type === "document") {
    const entregar = aoReceber as (retrato: DocumentSnapshot<T>) => void;
    return onSnapshot(alvo, opcoes, soConfirmados(entregar), aoFalhar);
  }
  const entregar = aoReceber as (retrato: QuerySnapshot<T>) => void;
  return onSnapshot(alvo, opcoes, soConfirmados(entregar), aoFalhar);
}
