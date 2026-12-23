export const darkColors = {
  bg: '#191817',
  bgElevated: '#201E1C',
  surface: '#232120',
  surfaceAlt: '#2C2927',
  hairline: '#34302D',
  border: '#403B37',
  text: '#EDE8E0',
  textSecondary: '#A89E92',
  textTertiary: '#726A60',
  textInverse: '#191817',
  accent: '#D08050',
  accentSoft: '#3A2C22',
  accentText: '#E8A878',
  success: '#93A883',
  successSoft: '#2A3026',
  warning: '#D9A441',
  danger: '#C2614E',
  dangerSoft: '#382422',
  overlay: 'rgba(10, 9, 8, 0.64)',
  tabBar: '#1F1D1B',
} as const;

export const lightColors = {
  bg: '#F6F2EA',
  bgElevated: '#FBF8F2',
  surface: '#FFFDF8',
  surfaceAlt: '#EFE9DE',
  hairline: '#E4DCCF',
  border: '#D5CABB',
  text: '#2B2620',
  textSecondary: '#776D60',
  textTertiary: '#A2968A',
  textInverse: '#FBF8F2',
  accent: '#A85B32',
  accentSoft: '#F0E2D5',
  accentText: '#8F4B26',
  success: '#5F7A4C',
  successSoft: '#E4EADB',
  warning: '#A67B1F',
  danger: '#A84438',
  dangerSoft: '#F2DFDB',
  overlay: 'rgba(43, 38, 32, 0.36)',
  tabBar: '#FBF8F2',
} as const;

export type Colors = { [K in keyof typeof darkColors]: string };

export const habitPaletteDark = [
  '#D08050',
  '#93A883',
  '#D9A441',
  '#7C93A8',
  '#A3829A',
  '#8F8A5E',
  '#C2614E',
  '#6FA391',
] as const;

export const habitPaletteLight = [
  '#A85B32',
  '#5F7A4C',
  '#A67B1F',
  '#4E6E8A',
  '#7D5A72',
  '#6B6640',
  '#A84438',
  '#3F7A66',
] as const;

export const fonts = {
  display: {
    regular: 'Newsreader_400Regular',
    medium: 'Newsreader_500Medium',
    semibold: 'Newsreader_600SemiBold',
    italic: 'Newsreader_400Regular_Italic',
  },
  body: {
    regular: 'Inter_400Regular',
    medium: 'Inter_500Medium',
    semibold: 'Inter_600SemiBold',
    bold: 'Inter_700Bold',
  },
} as const;

export const fontSizes = {
  hero: 56,
  title: 30,
  heading: 22,
  subheading: 17,
  body: 15,
  callout: 13,
  caption: 11,
} as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radii = {
  sm: 6,
  md: 10,
  lg: 14,
  pill: 999,
} as const;

export const hitSlop = { top: 12, bottom: 12, left: 12, right: 12 } as const;
