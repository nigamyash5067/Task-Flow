import Constants from 'expo-constants';

// Single source of truth: update version only in app.json
// "1.0.0" → R.V.1 | "2.0.0" → R.V.2 | "3.0.0" → R.V.3
export const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0';
export const DISPLAY_VERSION = `R.V.${APP_VERSION.split('.')[0]}`;

export const COLORS = {
  primary: '#5B4FCF',
  primaryLight: '#EEF0FF',
  primaryDark: '#3D35A0',
  background: '#F5F6FA',
  card: '#FFFFFF',
  textPrimary: '#1A1A2E',
  textSecondary: '#6B7280',
  textTertiary: '#9CA3AF',
  border: '#E5E7EB',
  success: '#10B981',
  danger: '#EF4444',
  warning: '#F59E0B',
  white: '#FFFFFF',
  shadow: 'rgba(91, 79, 207, 0.15)',
};

export const DARK_COLORS = {
  primary: '#7C6FE0',
  primaryLight: '#1E1B4B',
  primaryDark: '#5B4FCF',
  background: '#0F0F1A',
  card: '#1C1C2E',
  textPrimary: '#F1F5F9',
  textSecondary: '#94A3B8',
  textTertiary: '#64748B',
  border: '#2D2D44',
  success: '#10B981',
  danger: '#EF4444',
  warning: '#F59E0B',
  white: '#1C1C2E',
  shadow: 'rgba(0,0,0,0.4)',
};

export const PRIORITY = {
  HIGH: 'High',
  MEDIUM: 'Medium',
  LOW: 'Low',
};

export const PRIORITY_COLORS = {
  High: { bg: '#FEF2F2', text: '#EF4444', dot: '#EF4444' },
  Medium: { bg: '#FFFBEB', text: '#F59E0B', dot: '#F59E0B' },
  Low: { bg: '#F0FDF4', text: '#10B981', dot: '#10B981' },
};

export const FONTS = {
  regular: 'System',
  sizes: {
    xs: 11,
    sm: 13,
    base: 15,
    md: 17,
    lg: 20,
    xl: 24,
    xxl: 30,
  },
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};
