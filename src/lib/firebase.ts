import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, inMemoryPersistence, initializeAuth, type Auth } from "firebase/auth";
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from "firebase/firestore";

/**
 * Inicialização única do Firebase (RNF-10 — conecta-se ao mesmo projeto em
 * produção). As credenciais vêm de variáveis de ambiente (RNF-04); ver
 * `.env.example`. O guard com getApps() evita reinicialização durante o
 * hot-reload e a renderização no servidor do Next.js.
 */
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const app: FirebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);

/**
 * Firestore com cache local no navegador (IndexedDB). As telas abrem na hora
 * com o último estado conhecido e as escutas em tempo real (RNF-05) só baixam
 * o que mudou, em vez de tudo a cada página; o gerenciador de várias abas
 * deixa o cache valer em todas as abas abertas do sistema.
 *
 * Os dados ficam guardados no navegador mesmo depois de sair — aceitável
 * porque o sistema não é usado em computador compartilhado. No servidor (sem
 * IndexedDB) fica o cache em memória padrão. Se a instância já existir
 * (hot-reload do Next reavalia este módulo), reaproveita a existente.
 *
 * Firestore não valida as credenciais ao inicializar; pode ser criado já.
 */
function criarFirestore(): Firestore {
  if (typeof window === "undefined") return getFirestore(app);
  try {
    return initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    });
  } catch {
    return getFirestore(app);
  }
}

export const db: Firestore = criarFirestore();

/**
 * Erro de configuração: as variáveis de ambiente do Firebase (RNF-04) não foram
 * preenchidas. É um erro de ambiente, não de domínio — a mensagem já vem pronta
 * para exibição, pois a interface mostra `error.message` diretamente.
 */
export class FirebaseNaoConfiguradoError extends Error {
  constructor() {
    super(
      "Firebase não configurado: preencha as credenciais em .env.local (ver .env.example).",
    );
    this.name = "FirebaseNaoConfiguradoError";
  }
}

/** Verdadeiro quando as variáveis obrigatórias do Firebase estão preenchidas (RNF-04). */
export function firebaseConfigurado(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId);
}

/**
 * O Firebase Auth valida a apiKey no momento da criação e lança erro se ela
 * estiver ausente. A inicialização preguiçosa abaixo evita que o build quebre
 * quando as variáveis de ambiente ainda não foram preenchidas, e garante que o
 * Auth só é instanciado quando realmente usado. Sem configuração, lança um erro
 * tipado e legível em vez do `auth/invalid-api-key` cru do SDK.
 */
let authInstancia: Auth | undefined;
export function obterAuth(): Auth {
  if (!firebaseConfigurado()) throw new FirebaseNaoConfiguradoError();
  if (!authInstancia) authInstancia = getAuth(app);
  return authInstancia;
}

/**
 * Segunda instância do Firebase Auth, usada só para o Coordenador criar contas
 * de membros. `createUserWithEmailAndPassword` autentica a conta recém-criada
 * na instância em que roda — na principal, isso derrubaria a sessão do próprio
 * Coordenador. Numa instância separada e sem persistência, a conta nova vive só
 * em memória e é descartada logo depois, sem tocar na sessão de quem cadastrou.
 *
 * É a forma de fazer isso sem `firebase-admin`, que exigiria um servidor com
 * conta de serviço.
 */
const NOME_APP_CADASTRO = "cadastro-membros";
let authCadastroInstancia: Auth | undefined;
export function obterAuthCadastro(): Auth {
  if (!firebaseConfigurado()) throw new FirebaseNaoConfiguradoError();
  if (!authCadastroInstancia) {
    const appCadastro =
      getApps().find((a) => a.name === NOME_APP_CADASTRO) ??
      initializeApp(firebaseConfig, NOME_APP_CADASTRO);
    try {
      authCadastroInstancia = initializeAuth(appCadastro, { persistence: inMemoryPersistence });
    } catch {
      // Já inicializada (hot-reload do Next reavalia este módulo).
      authCadastroInstancia = getAuth(appCadastro);
    }
  }
  return authCadastroInstancia;
}
