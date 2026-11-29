import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, fonts, radius, space, type } from '@/theme';

export function tap(style: 'light' | 'medium' | 'success' = 'light') {
  if (style === 'success') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  else void Haptics.impactAsync(style === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/** Tela com rolagem, fundo e respiro para a barra de abas. */
export function Screen({
  children,
  scroll = true,
  dark = false,
  bottomInset = 24,
  contentStyle,
}: {
  children: ReactNode;
  scroll?: boolean;
  dark?: boolean;
  bottomInset?: number;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  const bg = dark ? colors.ink : colors.bg;
  const pad = [styles.screenContent, { paddingTop: insets.top + 16, paddingBottom: bottomInset }, contentStyle];
  if (!scroll) return <View style={[{ flex: 1, backgroundColor: bg }, pad]}>{children}</View>;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: bg }} contentContainerStyle={pad} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export function Header({ kicker, title, right }: { kicker?: string; title: string; right?: ReactNode }) {
  return (
    <View style={styles.header}>
      <View style={{ flex: 1, gap: 4 }}>
        {kicker ? <Text style={styles.kicker}>{kicker}</Text> : null}
        <Text style={type.title} accessibilityRole="header">
          {title}
        </Text>
      </View>
      {right}
    </View>
  );
}

export function SectionLabel({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <View style={styles.sectionRow}>
      <Text style={type.label} accessibilityRole="header">
        {children}
      </Text>
      {right}
    </View>
  );
}

export function Card({ children, dark, tint, style }: { children: ReactNode; dark?: boolean; tint?: string; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, dark && styles.cardDark, tint ? { backgroundColor: tint, borderColor: tint } : null, style]}>{children}</View>;
}

type ButtonVariant = 'primary' | 'dark' | 'outline' | 'ghost' | 'outlineDark';

export function Button({
  label,
  onPress,
  variant = 'primary',
  loading,
  disabled,
  icon,
  style,
  accessibilityLabel,
}: {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const v = buttonVariants[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled || !!loading, busy: !!loading }}
      disabled={disabled || loading}
      onPress={() => {
        tap();
        onPress?.();
      }}
      style={({ pressed }) => [styles.button, v.box, (disabled || loading) && { opacity: 0.5 }, pressed && { opacity: 0.85 }, style]}
    >
      {loading ? <ActivityIndicator color={v.text.color} /> : icon}
      <Text style={[styles.buttonText, v.text]}>{label}</Text>
    </Pressable>
  );
}

const buttonVariants: Record<ButtonVariant, { box: ViewStyle; text: TextStyle }> = {
  primary: { box: { backgroundColor: colors.lime }, text: { color: colors.ink } },
  dark: { box: { backgroundColor: colors.ink }, text: { color: colors.lime } },
  outline: { box: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.lineStrong }, text: { color: colors.ink, fontFamily: fonts.semibold } },
  outlineDark: { box: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.inkBorder }, text: { color: colors.onDark, fontFamily: fonts.semibold } },
  ghost: { box: { backgroundColor: 'transparent' }, text: { color: colors.indigo, fontFamily: fonts.semibold } },
};

export function Chip({
  label,
  selected,
  onPress,
  dark,
  primary,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  dark?: boolean;
  primary?: boolean;
}) {
  const on = selected || primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={() => {
        tap();
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.chip,
        dark ? styles.chipDark : styles.chipLight,
        on && (dark || primary ? styles.chipLime : styles.chipInk),
        pressed && { opacity: 0.8 },
      ]}
    >
      <Text style={[styles.chipText, dark && !on && { color: colors.onDark }, on && { fontFamily: fonts.bold, color: dark || primary ? colors.ink : colors.onDark }]}>{label}</Text>
    </Pressable>
  );
}

export function ProgressBar({ value, color = colors.ink, track = colors.lineSoft, height = 10 }: { value: number; color?: string; track?: string; height?: number }) {
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View
      style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
    >
      <View style={{ width: `${pct * 100}%`, height, borderRadius: height / 2, backgroundColor: color }} />
    </View>
  );
}

export function Pill({ label, bg, fg }: { label: string; bg: string; fg: string }) {
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Text style={[styles.pillText, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function IconButton({ children, onPress, label, dark, style }: { children: ReactNode; onPress?: PressableProps['onPress']; label: string; dark?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.iconButton, dark ? { backgroundColor: colors.inkSoft } : { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line }, pressed && { opacity: 0.8 }, style]}
    >
      {children}
    </Pressable>
  );
}

export function Empty({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <View style={styles.empty}>
      <Text style={type.h3}>{title}</Text>
      <Text style={[type.small, { textAlign: 'center' }]}>{body}</Text>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  screenContent: { paddingHorizontal: space.xl, gap: space.xl },
  header: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md },
  kicker: { fontFamily: fonts.medium, fontSize: 14, color: colors.muted },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.xl, padding: space.lg, gap: space.md },
  cardDark: { backgroundColor: colors.ink, borderColor: colors.ink },
  button: { minHeight: 54, borderRadius: 16, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  buttonText: { fontFamily: fonts.bold, fontSize: 16 },
  chip: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  chipLight: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.lineStrong },
  chipDark: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.inkBorder },
  chipInk: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipLime: { backgroundColor: colors.lime, borderColor: colors.lime },
  chipText: { fontFamily: fonts.medium, fontSize: 14, color: colors.ink },
  pill: { minHeight: 28, paddingHorizontal: 10, borderRadius: 14, justifyContent: 'center', alignSelf: 'flex-start' },
  pillText: { fontFamily: fonts.bold, fontSize: 12 },
  iconButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', gap: space.sm, paddingVertical: space.xxl, paddingHorizontal: space.lg },
});
