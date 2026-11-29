import React, { forwardRef } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { FullDayStoryLine } from '../utils/dashboardDayCompletion';

type Props = {
  dateLabel: string;
  lines: FullDayStoryLine[];
};

const COLUMN_WIDTH_RATIO = 0.7;
const COLUMN_MAX_W = 248;

const shadowStrong = {
  textShadowColor: 'rgba(0,0,0,0.9)',
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 6,
};

const shadowSoft = {
  textShadowColor: 'rgba(0,0,0,0.85)',
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 4,
};

/** Variante só texto (sem fundo glass), legível sobre foto. */
const FullDayStoryTextOnlyOverlay = forwardRef<View, Props>(({ dateLabel, lines }, ref) => {
  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <View ref={ref} collapsable={false} style={styles.columnOuter}>
        <View style={styles.column}>
          <Text style={[styles.dateText, shadowStrong]}>{dateLabel}</Text>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
          >
            {lines.map((line, i) => (
              <View key={`${line.kind}-${i}-${line.label.slice(0, 24)}`} style={styles.row}>
                <Ionicons name="checkmark-circle" size={16} color="#03DAC6" style={styles.rowIcon} />
                <Text style={[styles.rowText, shadowSoft]} numberOfLines={3}>
                  {line.label}
                </Text>
              </View>
            ))}
          </ScrollView>

          <Text style={[styles.footer, shadowSoft]}>One More Habit Tracker</Text>
        </View>
      </View>
    </View>
  );
});

FullDayStoryTextOnlyOverlay.displayName = 'FullDayStoryTextOnlyOverlay';

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    width: '100%',
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
    minHeight: 0,
  },
  columnOuter: {
    flex: 1,
    width: `${COLUMN_WIDTH_RATIO * 100}%` as `${number}%`,
    maxWidth: COLUMN_MAX_W,
    minHeight: 0,
    alignSelf: 'flex-start',
  },
  column: {
    flex: 1,
    minHeight: 0,
    paddingHorizontal: 2,
    paddingVertical: 4,
  },
  dateText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
    color: '#FFFFFF',
    marginBottom: 10,
  },
  scroll: {
    flex: 1,
    minHeight: 0,
  },
  scrollContent: {
    paddingBottom: 4,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 2,
  },
  rowIcon: {
    marginTop: 1,
  },
  rowText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    textDecorationLine: 'line-through',
    textDecorationColor: 'rgba(255,255,255,0.65)',
  },
  footer: {
    marginTop: 8,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: 'rgba(255,255,255,0.85)',
    textAlign: 'center',
  },
});

export default FullDayStoryTextOnlyOverlay;
