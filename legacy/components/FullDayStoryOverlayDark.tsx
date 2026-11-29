import React, { forwardRef } from 'react';
import { View, Text, StyleSheet, ScrollView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { FullDayStoryLine } from '../utils/dashboardDayCompletion';

type Props = {
  dateLabel: string;
  lines: FullDayStoryLine[];
};

const COLUMN_WIDTH_RATIO = 0.7;
const COLUMN_MAX_W = 248;

const glassTile = Platform.select({
  ios: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
  },
  android: { elevation: 8 },
  default: {},
});

/** Mesmo layout do glass claro, com “core” preto (chips escuros). */
const FullDayStoryOverlayDark = forwardRef<View, Props>(({ dateLabel, lines }, ref) => {
  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <View ref={ref} collapsable={false} style={styles.columnOuter}>
        <View style={styles.column}>
          <View style={[styles.dateChip, glassTile]}>
            <Text style={styles.dateChipText}>{dateLabel}</Text>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
          >
            {lines.map((line, i) => (
              <View
                key={`${line.kind}-${i}-${line.label.slice(0, 24)}`}
                style={[styles.itemChip, glassTile]}
              >
                <View style={styles.row}>
                  <Ionicons name="checkmark-circle" size={16} color="#03DAC6" style={styles.rowIcon} />
                  <Text style={styles.rowText} numberOfLines={3}>
                    {line.label}
                  </Text>
                </View>
              </View>
            ))}
          </ScrollView>

          <Text style={styles.footer}>One More Habit Tracker</Text>
        </View>
      </View>
    </View>
  );
});

FullDayStoryOverlayDark.displayName = 'FullDayStoryOverlayDark';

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
  dateChip: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(0,0,0,0.52)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginBottom: 6,
  },
  dateChipText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
    color: 'rgba(255,255,255,0.95)',
  },
  scroll: {
    flex: 1,
    minHeight: 0,
  },
  scrollContent: {
    paddingBottom: 2,
    gap: 6,
  },
  itemChip: {
    backgroundColor: 'rgba(0,0,0,0.52)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rowIcon: {
    marginTop: 0,
  },
  rowText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.94)',
    textDecorationLine: 'line-through',
    textDecorationColor: 'rgba(255,255,255,0.45)',
  },
  footer: {
    marginTop: 6,
    paddingTop: 2,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: 'rgba(255,255,255,0.5)',
    textAlign: 'center',
  },
});

export default FullDayStoryOverlayDark;
