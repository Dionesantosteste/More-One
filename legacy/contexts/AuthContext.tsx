import React, { createContext, useContext, useState, useEffect } from 'react';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut as firebaseSignOut, onAuthStateChanged, User as FirebaseUser, signInWithCredential, OAuthProvider, GoogleAuthProvider, sendPasswordResetEmail } from 'firebase/auth';
import { doc, setDoc, getDoc, getDocFromServer } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as AppleAuthentication from 'expo-apple-authentication';

import { auth, db } from '../services/firebase';
import { initPurchases, resetPurchasesUser, syncProEntitlement } from '../services/purchases';
import { getOrCreateUserAccount } from '../services/userAccount';
import { UserProfile, Habit, Meta } from '../types';
import { UserAccount } from '../types/domain';
import { TEMPLATE_BUNDLES } from '../constants/templates';
import { applyTemplateBundle } from '../utils/templateUtils';

interface AuthContextType {
  user: FirebaseUser | null;
  /** Conta enxuta (schemaVersion 2) — usar em telas novas. */
  account: UserAccount | null;
  /** Perfil legado com arrays embutidos — mantido só para as telas antigas. */
  userProfile: UserProfile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  signInWithApple: () => Promise<boolean>;
  signInWithGoogle: (idToken: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  updateUserProfile: (profile: Partial<UserProfile>) => Promise<void>;
  /** Relê `users/{uid}` — usar depois de mudar algo na conta (ex.: plano). */
  refreshAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * Amarra a sessão da loja ao uid e acerta o plano quando a assinatura mudou
 * fora do app (renovou, expirou, foi comprada em outro aparelho). Roda solto:
 * sem loja configurada não faz nada, e nunca segura o carregamento da tela.
 */
function syncPurchasesInBackground(uid: string, wasPro: boolean, onPlanChanged: () => void) {
  void (async () => {
    try {
      const ready = await initPurchases(uid);
      if (!ready) return;

      const isPro = await syncProEntitlement(uid);
      if (isPro !== wasPro) onPlanChanged();
    } catch (error) {
      console.error('Erro ao sincronizar a assinatura:', error);
    }
  })();
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);

      if (firebaseUser) {
        await loadUserProfile(firebaseUser.uid);
        const acc = await ensureAccount(firebaseUser);
        syncPurchasesInBackground(firebaseUser.uid, acc?.plan === 'pro', () => {
          void ensureAccount(firebaseUser);
        });
      } else {
        setUserProfile(null);
        setAccount(null);
      }

      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  /** Cria (ou atualiza para o schema atual) o documento enxuto da conta. */
  const ensureAccount = async (firebaseUser: FirebaseUser) => {
    try {
      const acc = await getOrCreateUserAccount(firebaseUser.uid, firebaseUser.email ?? '', {
        displayName: firebaseUser.displayName ?? undefined,
        photoURL: firebaseUser.photoURL ?? undefined,
      });
      setAccount(acc);
      return acc;
    } catch (error) {
      console.error('Erro ao carregar conta:', error);
      return null;
    }
  };

  const refreshAccount = async () => {
    const current = user ?? auth.currentUser;
    if (!current) return;
    await ensureAccount(current);
  };

  const loadUserProfile = async (uid: string, fromServer = false) => {
    try {
      const docRef = doc(db, 'users', uid);
      const docSnap = fromServer ? await getDocFromServer(docRef) : await getDoc(docRef);

      if (docSnap.exists()) {
        const data = docSnap.data() as UserProfile;
        setUserProfile({
          ...data,
          metas: data.metas ?? [],
          goals: data.goals ?? [],
          habits: data.habits ?? [],
          todos: data.todos ?? [],
        });
      }
    } catch (error) {
      console.error('Erro ao carregar perfil:', error);
    }
  };

  const signIn = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const signUp = async (email: string, password: string) => {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);

    let initialHabits: Habit[] = [];
    let initialMetas: Meta[] = [];
    
    try {
      const onboardingStr = await AsyncStorage.getItem('onboardingData');
      if (onboardingStr) {
         const onboardingData = JSON.parse(onboardingStr);
         if (onboardingData.templateId && onboardingData.templateId !== 'custom') {
            const bundle = TEMPLATE_BUNDLES.find(b => b.id === onboardingData.templateId);
            if (bundle) {
               // We need a fake updater just to extract the generated arrays
               let extractedHabits: Habit[] = [];
               let extractedMetas: Meta[] = [];
               await applyTemplateBundle(bundle, { habits: [], metas: [] } as any, async (updates) => {
                  if (updates.habits) extractedHabits = updates.habits as Habit[];
                  if (updates.metas) extractedMetas = updates.metas as Meta[];
               });
               initialHabits = extractedHabits;
               initialMetas = extractedMetas;
            }
         }
      }
    } catch (e) { console.error('Erro lendo onboarding templates:', e); }

    const newProfile: UserProfile = {
      uid: userCredential.user.uid,
      email: userCredential.user.email!,
      habits: initialHabits,
      goals: [],
      metas: initialMetas,
      todos: [],
      createdAt: new Date().toISOString(),
    };

    // merge: `onAuthStateChanged` já disparou e pode ter criado o documento da
    // conta v2 aqui. Sem merge, schemaVersion/displayName seriam apagados.
    await setDoc(doc(db, 'users', userCredential.user.uid), newProfile, { merge: true });
    setUserProfile(newProfile);

    // Conta enxuta (schemaVersion 2). Os arrays acima existem só para as telas legadas.
    await ensureAccount(userCredential.user);
  };

  const createProfileIfNotExists = async (uid: string, email: string) => {
    const docRef = doc(db, 'users', uid);
    const docSnap = await getDoc(docRef);
    if (!docSnap.exists()) {
      const newProfile: UserProfile = {
        uid,
        email,
        habits: [],
        goals: [],
        metas: [],
        todos: [],
        createdAt: new Date().toISOString(),
      };
      await setDoc(docRef, newProfile, { merge: true });
      setUserProfile(newProfile);
    }
  };

  const signInWithApple = async () => {
    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
      
      if (credential.identityToken) {
        const provider = new OAuthProvider('apple.com');
        const firebaseCredential = provider.credential({
          idToken: credential.identityToken,
        });
        const userCredential = await signInWithCredential(auth, firebaseCredential);
        await createProfileIfNotExists(userCredential.user.uid, userCredential.user.email || '');
        await ensureAccount(userCredential.user);
        return true;
      }
      return false;
    } catch (e: any) {
      if (e.code === 'ERR_REQUEST_CANCELED') {
        // usuário cancelou
        return false;
      }
      throw e;
    }
  };

  const signInWithGoogle = async (idToken: string) => {
    const firebaseCredential = GoogleAuthProvider.credential(idToken);
    const userCredential = await signInWithCredential(auth, firebaseCredential);
    await createProfileIfNotExists(userCredential.user.uid, userCredential.user.email || '');
    await ensureAccount(userCredential.user);
    return true;
  };

  const signOut = async () => {
    // Antes do logout do Firebase: o SDK da loja precisa soltar o App User ID
    // para a próxima conta neste aparelho não herdar o cache da anterior.
    await resetPurchasesUser();
    await firebaseSignOut(auth);
    await AsyncStorage.clear();
  };

  const updateUserProfile = async (updates: Partial<UserProfile>) => {
    if (!user) return;

    try {
      // Grava apenas os campos enviados, fazendo merge com o documento (não sobrescreve o doc inteiro)
      // JSON round-trip remove undefined (Firestore não aceita undefined)
      const payload = JSON.parse(JSON.stringify(updates)) as Partial<UserProfile>;

      await setDoc(doc(db, 'users', user.uid), payload, { merge: true });

      // Atualiza o estado local: mescla com o perfil atual ou com objeto vazio
      setUserProfile((prev) => {
        const next = prev
          ? { ...prev, ...updates }
          : {
            uid: user.uid,
            email: user.email ?? '',
            habits: updates.habits ?? [],
            goals: updates.goals ?? [],
            metas: updates.metas ?? [],
            todos: updates.todos ?? [],
            createdAt: updates.createdAt ?? new Date().toISOString(),
          };
        return next as UserProfile;
      });

      // Garante que o estado fique em sync com o Firestore: recarrega do servidor após salvar
      await loadUserProfile(user.uid, true);
      // `users/{uid}` também é o documento da conta v2 — recarrega para as telas novas.
      await ensureAccount(user);
    } catch (error) {
      console.error('Erro ao salvar perfil:', error);
      throw error;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        account,
        userProfile,
        loading,
        signIn,
        signUp,
        resetPassword,
        signInWithApple,
        signInWithGoogle,
        signOut,
        updateUserProfile,
        refreshAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth deve ser usado dentro de um AuthProvider');
  }
  return context;
}
