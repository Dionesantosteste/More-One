/** Design system do One More 2.0 — mesmas cores e tipos do protótipo aprovado. */

export const colors = {
  bg: '#F4F4F1',
  surface: '#FFFFFF',
  ink: '#15171A',
  inkSoft: '#1F2227',
  inkLine: '#2C3036',
  inkBorder: '#3A3E45',
  muted: '#5F6368',
  mutedStrong: '#4A4E54',
  mutedOnDark: '#B9BCC2',
  line: '#E4E4DF',
  lineSoft: '#EFEFEA',
  lineStrong: '#D5D6CF',
  onDark: '#F4F4F1',
  lime: '#C8F04A',
  limeSoft: '#E9F9B8',
  limeInk: '#2F3A0C',
  limeFaint: '#FAFDEF',
  indigo: '#3F43D6',
  indigoStrong: '#2B2FB0',
  indigoSoft: '#E3E4FB',
  /** Índigo legível sobre fundo escuro. */
  indigoLight: '#8D90F0',
  coral: '#E8613C',
  coralSoft: '#FDE3D9',
  coralInk: '#7A2A12',
  partner: '#F7A88B',
  partnerSoft: '#FBD5C8',
  danger: '#C2381B',
} as const;

export const fonts = {
  display: 'SpaceGrotesk_700Bold',
  displaySemi: 'SpaceGrotesk_600SemiBold',
  body: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;
export const radius = { sm: 10, md: 14, lg: 18, xl: 22, xxl: 24, pill: 999 } as const;

export const type = {
  title: { fontFamily: fonts.display, fontSize: 32, letterSpacing: -0.6, color: colors.ink },
  h2: { fontFamily: fonts.display, fontSize: 22, letterSpacing: -0.3, color: colors.ink },
  h3: { fontFamily: fonts.display, fontSize: 19, letterSpacing: -0.2, color: colors.ink },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.ink },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 16, color: colors.ink },
  small: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.muted },
  label: { fontFamily: fonts.semibold, fontSize: 13, letterSpacing: 1, textTransform: 'uppercase' as const, color: colors.muted },
  number: { fontFamily: fonts.display, fontSize: 26, color: colors.ink },
} as const;
