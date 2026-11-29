import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import Purchases, { type CustomerInfo, type PurchasesPackage } from 'react-native-purchases';

/** Entitlement configurado no RevenueCat que libera o Pro. */
export const PRO_ENTITLEMENT = 'pro';

/** Limites do plano grátis. */
export const FREE_LIMITS = { habits: 3, goals: 1, assistantPerDay: 5 } as const;

const apiKey = Platform.select({
  ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY,
  android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY,
});

let configured = false;

/** RevenueCat precisa de build nativo (não roda no Expo Go) e de chave no .env. */
export function purchasesAvailable(): boolean {
  return !!apiKey && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient && Platform.OS !== 'web';
}

export async function initPurchases(uid: string): Promise<void> {
  if (!purchasesAvailable()) return;
  if (!configured) {
    Purchases.configure({ apiKey: apiKey as string, appUserID: uid });
    configured = true;
    return;
  }
  await Purchases.logIn(uid);
}

export async function resetPurchases(): Promise<void> {
  if (!configured) return;
  try {
    await Purchases.logOut();
  } catch {
    // Usuário anônimo: nada a deslogar.
  }
}

export function isPro(info: CustomerInfo | null): boolean {
  return !!info?.entitlements.active[PRO_ENTITLEMENT];
}

export async function getCustomerInfo(): Promise<CustomerInfo | null> {
  if (!configured) return null;
  return Purchases.getCustomerInfo();
}

export function onCustomerInfo(listener: (info: CustomerInfo) => void): () => void {
  if (!configured) return () => {};
  Purchases.addCustomerInfoUpdateListener(listener);
  return () => Purchases.removeCustomerInfoUpdateListener(listener);
}

export interface ProPackages {
  annual: PurchasesPackage | null;
  monthly: PurchasesPackage | null;
}

export async function getProPackages(): Promise<ProPackages> {
  if (!configured) return { annual: null, monthly: null };
  const offerings = await Purchases.getOfferings();
  const current = offerings.current;
  return { annual: current?.annual ?? null, monthly: current?.monthly ?? null };
}

/** Retorna true se o Pro ficou ativo; false se a pessoa cancelou. */
export async function buy(pkg: PurchasesPackage): Promise<boolean> {
  try {
    const { customerInfo } = await Purchases.purchasePackage(pkg);
    return isPro(customerInfo);
  } catch (e) {
    if ((e as { userCancelled?: boolean }).userCancelled) return false;
    throw e;
  }
}

export async function restore(): Promise<boolean> {
  if (!configured) return false;
  return isPro(await Purchases.restorePurchases());
}
