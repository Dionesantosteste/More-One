// Copie .env.example para .env e preencha com suas credenciais do Firebase
// As variáveis EXPO_PUBLIC_ são injetadas pelo Expo em build time
//
// Além do Firebase, o .env aceita as chaves públicas do RevenueCat (assinatura
// One More Pro — ver services/purchases.ts). Sem elas o app roda normalmente e
// a tela Pro cai no código promocional:
//
//   EXPO_PUBLIC_REVENUECAT_IOS_API_KEY=appl_xxx
//   EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY=goog_xxx   (opcional)
//   EXPO_PUBLIC_REVENUECAT_ENTITLEMENT_ID=pro         (opcional, default 'pro')

export const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY!,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN!,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID!,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET!,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID!,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID!,
};
