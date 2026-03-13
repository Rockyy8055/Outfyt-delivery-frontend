export const palette = {
  background: '#050511',
  surface: 'rgba(15, 17, 37, 0.85)',
  surfaceElevated: 'rgba(28, 32, 58, 0.9)',
  primary: '#6C5CE7',
  primaryNeon: '#8CFFDA',
  accent: '#FF6B6B',
  success: '#00D09C',
  warning: '#FFB800',
  error: '#FF4D4D',
  textPrimary: '#F8F8FF',
  textSecondary: 'rgba(248, 248, 255, 0.7)',
  muted: 'rgba(248, 248, 255, 0.4)',
  border: 'rgba(140, 255, 218, 0.2)',
  glassStroke: 'rgba(255, 255, 255, 0.08)',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const radii = {
  sm: 10,
  md: 18,
  lg: 28,
  pill: 999,
};

export const shadows = {
  glow: {
    shadowColor: palette.primaryNeon,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 16,
    elevation: 10,
  },
  surface: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
    elevation: 12,
  },
};

export const typography = {
  headingXL: {
    fontSize: 32,
    fontWeight: '700' as const,
    letterSpacing: 0.3,
  },
  headingLg: {
    fontSize: 24,
    fontWeight: '700' as const,
    letterSpacing: 0.2,
  },
  headingMd: {
    fontSize: 20,
    fontWeight: '600' as const,
    letterSpacing: 0.2,
  },
  body: {
    fontSize: 16,
    fontWeight: '400' as const,
    letterSpacing: 0.1,
  },
  caption: {
    fontSize: 12,
    fontWeight: '400' as const,
    letterSpacing: 1.2,
    textTransform: 'uppercase' as const,
  },
};

export const theme = {
  palette,
  spacing,
  radii,
  typography,
  shadows,
};

export type Theme = typeof theme;
