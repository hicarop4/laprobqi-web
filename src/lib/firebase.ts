import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";

/**
 * Inicialização única do Firebase (RNF-11 — conecta-se ao mesmo projeto em
 * produção). As credenciais vêm de variáveis de ambiente (RNF-05); ver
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

/** Firestore não valida as credenciais ao inicializar; pode ser criado já. */
export const db: Firestore = getFirestore(app);

/**
 * O Firebase Auth valida a apiKey no momento da criação e lança erro se ela
 * estiver ausente. A inicialização preguiçosa abaixo evita que o build quebre
 * quando as variáveis de ambiente ainda não foram preenchidas, e garante que o
 * Auth só é instanciado quando realmente usado.
 */
let authInstancia: Auth | undefined;
export function obterAuth(): Auth {
  if (!authInstancia) authInstancia = getAuth(app);
  return authInstancia;
}
