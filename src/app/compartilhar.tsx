import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View, type HostInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';

import { Icon } from '@/components/icon';
import { Button, Chip } from '@/components/ui';
import { JOURNEY_CATALOG } from '@/data/challenges';
import { formatLong } from '@/lib/dates';
import { habitDueOn, isDone, streak } from '@/lib/stats';
import { useApp } from '@/state/app';
import { colors, fonts } from '@/theme';

type Look = 'Escuro' | 'Limão' | 'Foto';

export default function Compartilhar() {
  const { run: runId, day } = useLocalSearchParams<{ run?: string; day?: string }>();
  const insets = useSafeAreaInsets();
  const { habits, logIndex, today, runs } = useApp();
  const [look, setLook] = useState<Look>('Escuro');
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const story = useRef<HostInstance>(null);

  const run = runs.find((r) => r.id === runId);
  const journey = run ? JOURNEY_CATALOG.find((j) => j.id === run.challengeId) : undefined;
  const doneToday = habits.filter((h) => habitDueOn(h, logIndex, today) && isDone(logIndex, h.id, today)).map((h) => h.title);
  const count = streak(habits, logIndex, today);

  const title = journey ? `Dia ${day} de ${journey.durationDays}.` : 'Dia\ncompleto.';
  const lines = journey ? [journey.title, journey.shareCopy.progressHook].filter(Boolean) : doneToday.slice(0, 6);

  const bg = look === 'Limão' ? colors.lime : colors.ink;
  const fg = look === 'Limão' ? colors.ink : colors.onDark;

  const pickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85, allowsEditing: true, aspect: [9, 16] });
    if (!res.canceled && res.assets[0]) {
      setPhoto(res.assets[0].uri);
      setLook('Foto');
    }
  };

  const share = async () => {
    if (!story.current) return;
    setBusy(true);
    try {
      const uri = await captureRef(story.current as unknown as number, { format: 'png', quality: 1, width: 1080, height: 1920 });
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert('Compartilhar indisponível neste aparelho.');
        return;
      }
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Compartilhar o dia', UTI: 'public.png' });
    } catch (e) {
      Alert.alert('Não deu para gerar a imagem', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}>
      <View style={styles.top}>
        <Pressable onPress={() => router.back()} style={styles.close} accessibilityRole="button" accessibilityLabel="Fechar">
          <Icon name="close" size={20} color={colors.onDark} strokeWidth={2.2} />
        </Pressable>
        <Text style={styles.topTitle}>{journey ? 'Compartilhar o desafio' : 'Compartilhar o dia'}</Text>
        <View style={{ width: 44 }} />
      </View>

      <View ref={story} collapsable={false} style={[styles.story, { backgroundColor: bg }]}>
        {look === 'Foto' && photo ? (
          <>
            <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="cover" />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(14,16,19,0.55)' }]} />
          </>
        ) : null}
        <View style={styles.storyInner}>
          <View style={styles.brand}>
            <View style={styles.brandMark}>
              <Text style={styles.brandMarkText}>+1</Text>
            </View>
            <Text style={[styles.brandName, { color: look === 'Foto' ? colors.onDark : fg }]}>One More</Text>
          </View>
          <View style={{ flex: 1 }} />
          <Text style={[styles.date, { color: look === 'Foto' ? colors.onDark : fg }]}>{formatLong(today)}</Text>
          <Text style={[styles.big, { color: look === 'Foto' ? colors.onDark : fg }]}>{title}</Text>
          <View style={{ gap: 10 }}>
            {lines.map((l) => (
              <View key={l} style={styles.line}>
                <View style={[styles.tick, look === 'Limão' && { backgroundColor: colors.ink }]}>
                  <Icon name="check" size={14} color={look === 'Limão' ? colors.lime : colors.ink} strokeWidth={3} />
                </View>
                <Text style={[styles.lineText, { color: look === 'Foto' ? colors.onDark : fg }, !journey && styles.strike]} numberOfLines={2}>
                  {l}
                </Text>
              </View>
            ))}
          </View>
          {count > 0 ? (
            <View style={styles.streak}>
              <Icon name="flame" size={20} color={colors.coral} />
              <Text style={[styles.streakText, { color: look === 'Foto' ? colors.onDark : fg }]}>
                {count} {count === 1 ? 'dia seguido' : 'dias seguidos'}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.looks} accessibilityRole="radiogroup">
        {(['Escuro', 'Limão'] as Look[]).map((l) => (
          <Chip key={l} label={l} selected={look === l} dark onPress={() => setLook(l)} />
        ))}
        <Chip label="Foto" selected={look === 'Foto'} dark onPress={() => void pickPhoto()} />
      </View>

      <Button label="Compartilhar" loading={busy} onPress={() => void share()} icon={<Icon name="share" size={18} />} style={{ alignSelf: 'stretch' }} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0E1013', paddingHorizontal: 20, alignItems: 'center', gap: 16 },
  top: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.inkSoft, alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontFamily: fonts.semibold, fontSize: 16, color: colors.onDark },
  story: { width: '78%', aspectRatio: 9 / 16, borderRadius: 24, overflow: 'hidden' },
  storyInner: { flex: 1, padding: 24, gap: 16 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandMark: { width: 28, height: 28, borderRadius: 8, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.ink },
  brandMarkText: { fontFamily: fonts.display, fontSize: 13, color: colors.ink },
  brandName: { fontFamily: fonts.displaySemi, fontSize: 15 },
  date: { fontFamily: fonts.semibold, fontSize: 13, opacity: 0.85 },
  big: { fontFamily: fonts.display, fontSize: 38, lineHeight: 40, letterSpacing: -1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tick: { width: 22, height: 22, borderRadius: 7, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  lineText: { flex: 1, fontFamily: fonts.medium, fontSize: 16 },
  strike: { textDecorationLine: 'line-through' },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  streakText: { fontFamily: fonts.display, fontSize: 18 },
  looks: { flexDirection: 'row', gap: 8 },
});
