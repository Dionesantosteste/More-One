import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { PurchasesPackage } from 'react-native-purchases';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Button, tap } from '@/components/ui';
import { buy, FREE_LIMITS, getProPackages, purchasesAvailable, restore } from '@/lib/purchases';
import { useApp } from '@/state/app';
import { colors, fonts, type } from '@/theme';

const PERKS = [
  { t: 'Hábitos e metas ilimitados', d: `O plano grátis vai até ${FREE_LIMITS.habits} hábitos e ${FREE_LIMITS.goals} meta.` },
  { t: 'Todos os desafios', d: 'Bíblia em 1 ano, Detox Digital, 30 Dias de Disciplina e mais.' },
  { t: 'Assistente com IA', d: 'Converse do seu jeito: ele entende qualquer meta e monta o plano.' },
  { t: 'Insights e previsão', d: 'Quando você vai bater a meta e o que está atrapalhando.' },
  { t: 'Juntos sem limites', d: 'Metas, tarefas e desafios a dois.' },
];

const HEADLINE: Record<string, string> = {
  goals: 'Mais de uma meta? Aqui não tem teto.',
  habits: 'Seu quarto hábito começa no Pro.',
  challenge: 'Este desafio é do Pro.',
  insights: 'Descubra o que está atrapalhando.',
  assistant: 'Planeje qualquer meta conversando.',
};

export default function Pro() {
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  const insets = useSafeAreaInsets();
  const { isPro, logs } = useApp();
  const [plan, setPlan] = useState<'annual' | 'monthly'>('annual');
  const [pkgs, setPkgs] = useState<{ annual: PurchasesPackage | null; monthly: PurchasesPackage | null }>({ annual: null, monthly: null });
  const [busy, setBusy] = useState(false);
  const available = purchasesAvailable();

  useEffect(() => {
    if (!available) return;
    getProPackages()
      .then(setPkgs)
      .catch(() => {});
  }, [available]);

  const selected = plan === 'annual' ? pkgs.annual : pkgs.monthly;
  const annualPrice = pkgs.annual?.product.priceString;
  const annualPerMonth = pkgs.annual?.product.pricePerMonthString;
  const monthlyPrice = pkgs.monthly?.product.priceString;
  const hasTrial = !!pkgs.annual?.product.introPrice;

  const purchase = async () => {
    if (!selected) {
      Alert.alert('Assinaturas indisponíveis', 'Não consegui carregar os planos agora. Verifique a conexão e tente de novo.');
      return;
    }
    setBusy(true);
    try {
      const ok = await buy(selected);
      if (ok) {
        tap('success');
        router.back();
      }
    } catch (e) {
      Alert.alert('A compra não foi concluída', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const doRestore = async () => {
    setBusy(true);
    try {
      const ok = await restore();
      Alert.alert(ok ? 'Pro restaurado!' : 'Nenhuma assinatura encontrada nesta conta Apple.');
      if (ok) router.back();
    } finally {
      setBusy(false);
    }
  };

  if (isPro) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top + 24, gap: 16 }]}>
        <Text style={type.title}>Você é Pro.</Text>
        <Text style={type.body}>Tudo liberado. Para gerenciar ou cancelar, use os Ajustes do iPhone.</Text>
        <Button label="Gerenciar assinatura" variant="outline" onPress={() => void Linking.openURL(Platform.OS === 'ios' ? 'https://apps.apple.com/account/subscriptions' : 'https://play.google.com/store/account/subscriptions')} />
        <Button label="Fechar" variant="dark" onPress={() => router.back()} />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: 16 }]}>
      <ScrollView contentContainerStyle={{ gap: 20, paddingBottom: 16 }}>
        <View style={styles.top}>
          <Pressable onPress={() => router.back()} style={styles.close} accessibilityRole="button" accessibilityLabel="Fechar">
            <Icon name="close" size={20} />
          </Pressable>
          {available ? (
            <Pressable onPress={() => void doRestore()} accessibilityRole="button" hitSlop={8}>
              <Text style={styles.restore}>Restaurar compra</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={{ gap: 10 }}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>ONE MORE PRO</Text>
          </View>
          <Text style={type.title}>{HEADLINE[reason ?? ''] ?? (logs.length > 10 ? `Você já fez ${logs.length} check-ins. Imagine o próximo ano.` : 'Vá além do primeiro passo.')}</Text>
        </View>

        <View style={{ gap: 12 }}>
          {PERKS.map((p) => (
            <View key={p.t} style={styles.perk}>
              <View style={styles.perkIcon}>
                <Icon name="check" size={16} strokeWidth={3} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={type.bodyStrong}>{p.t}</Text>
                <Text style={type.small}>{p.d}</Text>
              </View>
            </View>
          ))}
        </View>

        {available ? (
          <View style={{ gap: 10 }} accessibilityRole="radiogroup">
            {(['annual', 'monthly'] as const).map((id) => {
              const on = plan === id;
              const pkg = id === 'annual' ? pkgs.annual : pkgs.monthly;
              return (
                <Pressable
                  key={id}
                  onPress={() => setPlan(id)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  style={[styles.plan, on ? styles.planOn : null]}
                >
                  <View style={styles.radio}>{on ? <View style={styles.radioDot} /> : null}</View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={type.bodyStrong}>{id === 'annual' ? 'Anual' : 'Mensal'}</Text>
                    <Text style={type.small}>
                      {pkg
                        ? id === 'annual'
                          ? `${annualPrice}/ano${annualPerMonth ? ` · equivale a ${annualPerMonth}/mês` : ''}`
                          : `${monthlyPrice}/mês`
                        : 'Carregando preço…'}
                    </Text>
                  </View>
                  {id === 'annual' && hasTrial ? (
                    <View style={styles.trial}>
                      <Text style={styles.trialText}>7 dias grátis</Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        ) : (
          <View style={styles.plan}>
            <Text style={type.body}>As assinaturas aparecem no app instalado pela App Store ou TestFlight.</Text>
          </View>
        )}

        {hasTrial && plan === 'annual' ? (
          <View style={styles.timeline}>
            <Text style={type.bodyStrong}>Como funciona o teste</Text>
            <Text style={type.body}>
              <Text style={{ fontFamily: fonts.bold }}>Hoje </Text>acesso completo ao Pro.
            </Text>
            <Text style={type.body}>
              <Text style={{ fontFamily: fonts.bold }}>Dia 5 </Text>a App Store avisa que o teste está acabando.
            </Text>
            <Text style={type.body}>
              <Text style={{ fontFamily: fonts.bold }}>Dia 7 </Text>começa a cobrança. Cancele quando quiser.
            </Text>
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Button
          label={plan === 'annual' && hasTrial ? 'Começar 7 dias grátis' : plan === 'annual' ? 'Assinar anual' : 'Assinar mensal'}
          variant="dark"
          loading={busy}
          disabled={!available}
          onPress={() => void purchase()}
        />
        <Text style={[type.small, { textAlign: 'center', fontSize: 12 }]}>
          {plan === 'annual' && hasTrial && annualPrice ? `Sem cobrança hoje. Depois, ${annualPrice}/ano. ` : ''}Renovação automática; cancele nos Ajustes do iPhone.
        </Text>
        <View style={styles.legal}>
          <Pressable onPress={() => void Linking.openURL('https://www.apple.com/legal/internet-services/itunes/dev/stdeula/')} accessibilityRole="link">
            <Text style={styles.legalText}>Termos de uso</Text>
          </Pressable>
          <Pressable onPress={() => void Linking.openURL(process.env.EXPO_PUBLIC_PRIVACY_URL ?? 'https://onemore.app/privacidade')} accessibilityRole="link">
            <Text style={styles.legalText}>Privacidade</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 20 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  restore: { fontFamily: fonts.semibold, fontSize: 14, color: colors.indigo },
  badge: { alignSelf: 'flex-start', minHeight: 28, paddingHorizontal: 12, borderRadius: 14, backgroundColor: colors.ink, justifyContent: 'center' },
  badgeText: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 0.8, color: colors.lime },
  perk: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  perkIcon: { width: 28, height: 28, borderRadius: 9, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  plan: { borderRadius: 18, padding: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', gap: 12 },
  planOn: { borderWidth: 2, borderColor: colors.ink },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.ink },
  trial: { minHeight: 26, paddingHorizontal: 10, borderRadius: 13, backgroundColor: colors.ink, justifyContent: 'center' },
  trialText: { fontFamily: fonts.bold, fontSize: 12, color: colors.lime },
  timeline: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 18, padding: 16, gap: 8 },
  footer: { paddingTop: 12, gap: 8, borderTopWidth: 1, borderTopColor: colors.line },
  legal: { flexDirection: 'row', justifyContent: 'center', gap: 20 },
  legalText: { fontFamily: fonts.medium, fontSize: 12, color: colors.indigo, textDecorationLine: 'underline' },
});
