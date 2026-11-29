// Credenciais lidas do .env (prefixo EXPO_PUBLIC_ é obrigatório para o Expo injetar em build time)
// Para builds EAS, cadastre as mesmas variáveis em Project → Environment variables no painel EAS

const apiKey            = process.env.EXPO_PUBLIC_FIREBASE_API_KEY;
const authDomain        = process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN;
const projectId         = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID;
const storageBucket     = process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET;
const messagingSenderId = process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID;
const appId             = process.env.EXPO_PUBLIC_FIREBASE_APP_ID;

if (!apiKey || !authDomain || !projectId || !storageBucket || !messagingSenderId || !appId) {
  const missing = [
    !apiKey && 'EXPO_PUBLIC_FIREBASE_API_KEY',
    !authDomain && 'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN',
    !projectId && 'EXPO_PUBLIC_FIREBASE_PROJECT_ID',
    !storageBucket && 'EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET',
    !messagingSenderId && 'EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID',
    !appId && 'EXPO_PUBLIC_FIREBASE_APP_ID',
  ].filter(Boolean).join(', ');
  throw new Error(`[firebaseConfig] Variáveis ausentes no build: ${missing}`);
}

export const firebaseConfig = {
  apiKey,
  authDomain,
  projectId,
  storageBucket,
  messagingSenderId,
  appId,
};
