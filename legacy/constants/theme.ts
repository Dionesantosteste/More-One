/**
 * One More — design tokens (reboot MVP)
 * Editorial + wellness: creme, sálvia, terracota.
 */

export const colors = {
  // Brand
  primary: '#708A78', // sálvia
  primarySoft: '#E4EBE5',
  accent: '#D98B6A', // terracota
  accentSoft: 'rgba(217, 139, 106, 0.16)',

  // Surfaces
  background: '#F8F7F3', // creme
  surface: '#FFFFFF',
  surfaceMuted: '#E9E3D8', // bege
  surfaceElevated: '#FFFEFA',

  // Text
  text: '#20211F',
  textSecondary: '#6B6E68',
  textTertiary: '#9A9D97',
  textOnPrimary: '#FFFFFF',
  textOnAccent: '#FFFFFF',

  // Borders
  border: '#E2DDD4',
  borderLight: '#EEEBE4',

  // States
  success: '#5F8F6B',
  warning: '#C9953A',
  error: '#C45C5C',
  info: '#5B7C99',

  // Pace
  paceAhead: '#5F8F6B',
  paceOnTrack: '#708A78',
  paceBehind: '#D98B6A',

  // Overlay / shadow
  overlay: 'rgba(32, 33, 31, 0.45)',
  overlayLight: 'rgba(32, 33, 31, 0.2)',
  shadow: 'rgba(32, 33, 31, 0.12)',

  // Legacy meta badges (mantidos para telas antigas até migrar)
  projeto: '#708A78',
  habitoDiario: '#5F8F6B',
  persistente: '#D98B6A',
  diasEspecificos: '#C9953A',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
};

export const borderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  round: 999,
};

export const fontSize = {
  xs: 11,
  sm: 13,
  base: 15,
  md: 16,
  lg: 18,
  xl: 20,
  xxl: 24,
  xxxl: 28,
  huge: 32,
  display: 36,
};

export const fontWeight = {
  regular: '400' as const,
  medium: '500' as const,
  semibold: '600' as const,
  bold: '700' as const,
};

/** Serif nos títulos; sans no corpo (system até carregar fontes dedicadas). */
export const typography = {
  display: {
    fontFamily: 'Georgia',
    fontSize: fontSize.display,
    fontWeight: fontWeight.regular,
    color: colors.text,
  },
  title: {
    fontFamily: 'Georgia',
    fontSize: fontSize.xxl,
    fontWeight: fontWeight.regular,
    color: colors.text,
  },
  titleSm: {
    fontFamily: 'Georgia',
    fontSize: fontSize.xl,
    fontWeight: fontWeight.regular,
    color: colors.text,
  },
  body: {
    fontFamily: 'System',
    fontSize: fontSize.base,
    fontWeight: fontWeight.regular,
    color: colors.text,
  },
  bodyStrong: {
    fontFamily: 'System',
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.text,
  },
  caption: {
    fontFamily: 'System',
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.textSecondary,
  },
  label: {
    fontFamily: 'System',
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.textSecondary,
    letterSpacing: 0.4,
    textTransform: 'uppercase' as const,
  },
};

export const shadows = {
  soft: {
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 3,
  },
  card: {
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 2,
  },
};

export default {
  colors,
  spacing,
  borderRadius,
  fontSize,
  fontWeight,
  typography,
  shadows,
};
