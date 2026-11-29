import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  OAuthProvider,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  updateProfile,
} from 'firebase/auth';

import { auth } from '@/lib/firebase';
import { cancelAllReminders } from '@/lib/notifications';

/** Áreas escolhidas na tela de boas-vindas, usadas ao criar o perfil. */
export const onboardingDraft: { areas: string[]; name: string } = { areas: [], name: '' };

async function appleCredential() {
  const rawNonce = Crypto.randomUUID() + Crypto.randomUUID();
  const hashed = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
  const res = await AppleAuthentication.signInAsync({
    requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
    nonce: hashed,
  });
  if (!res.identityToken) throw new Error('A Apple não retornou o token de login.');
  const credential = new OAuthProvider('apple.com').credential({ idToken: res.identityToken, rawNonce });
  return { credential, givenName: res.fullName?.givenName ?? '' };
}

export async function signInWithApple(): Promise<{ name: string } | null> {
  try {
    const { credential, givenName } = await appleCredential();
    const result = await signInWithCredential(auth, credential);
    if (givenName && !result.user.displayName) await updateProfile(result.user, { displayName: givenName });
    return { name: givenName || result.user.displayName || '' };
  } catch (e) {
    if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return null;
    throw e;
  }
}

export async function signInWithEmail(email: string, password: string) {
  await signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function signUpWithEmail(name: string, email: string, password: string) {
  const res = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (name) await updateProfile(res.user, { displayName: name });
}

export async function resetPassword(email: string) {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function signOut() {
  await cancelAllReminders().catch(() => {});
  await fbSignOut(auth);
}

/** Exclui a conta (exigência da App Store). Contas Apple pedem nova confirmação. */
export async function deleteAccount() {
  const user = auth.currentUser;
  if (!user) return;
  try {
    await deleteUser(user);
  } catch (e) {
    if ((e as { code?: string }).code !== 'auth/requires-recent-login') throw e;
    if (user.providerData.some((p) => p.providerId === 'apple.com')) {
      const { credential } = await appleCredential();
      await reauthenticateWithCredential(user, credential);
      await deleteUser(user);
      return;
    }
    throw new Error('Por segurança, saia e entre de novo antes de excluir a conta.');
  }
  await cancelAllReminders().catch(() => {});
}

export function authErrorMessage(e: unknown): string {
  const code = (e as { code?: string }).code ?? '';
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) return 'E-mail ou senha incorretos.';
  if (code.includes('email-already-in-use')) return 'Este e-mail já tem conta. Toque em “Já tenho conta”.';
  if (code.includes('weak-password')) return 'A senha precisa de pelo menos 6 caracteres.';
  if (code.includes('invalid-email')) return 'Este e-mail não parece válido.';
  if (code.includes('network')) return 'Sem conexão. Tente de novo.';
  if (code.includes('too-many-requests')) return 'Muitas tentativas. Espere um pouco e tente de novo.';
  return (e as Error).message ?? 'Algo deu errado.';
}
