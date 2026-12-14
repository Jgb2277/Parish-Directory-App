import { Platform } from 'react-native';

// ─── Tab Bar Colors ───────────────────────────
const tintColorLight = '#0a7ea4';
const tintColorDark = '#fff';

export const Colors = {
  light: {
    text: '#11181C',
    background: '#fff',
    tint: tintColorLight,
    icon: '#687076',
    tabIconDefault: '#687076',
    tabIconSelected: tintColorLight,
  },
  dark: {
    text: '#ECEDEE',
    background: '#151718',
    tint: tintColorDark,
    icon: '#9BA1A6',
    tabIconDefault: '#9BA1A6',
    tabIconSelected: tintColorDark,
  },
};

// ─── Fonts ────────────────────────────────────
export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded: "'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});

export const Theme = {
  colors: {
    bg: '#0F1115',
    surface: '#171A20',
    surfaceElevated: '#1F242D',
    surfaceSubtle: '#13161C',
    border: 'rgba(244, 241, 234, 0.08)',
    borderStrong: 'rgba(244, 241, 234, 0.16)',
    textPrimary: '#F4F1EA',
    textSecondary: '#9A9892',
    textMuted: '#6E6D68',
    accent: '#C9A75C',
    accentSoft: 'rgba(201, 167, 92, 0.14)',
    primaryBg: '#EAE4D7',
    primaryText: '#111317',
    success: '#4E9A74',
    successSoft: 'rgba(78, 154, 116, 0.14)',
    warning: '#D49A4A',
    warningSoft: 'rgba(212, 154, 74, 0.14)',
    danger: '#C85A54',
    dangerSoft: 'rgba(200, 90, 84, 0.14)',
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    xxl: 32,
  },
  radius: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    full: 999,
  },
  typography: {
    heroTitle: {
      fontSize: 24,
      fontWeight: '600' as const,
      letterSpacing: -0.3,
      lineHeight: 30,
    },
    screenTitle: {
      fontSize: 20,
      fontWeight: '600' as const,
      letterSpacing: -0.2,
      lineHeight: 26,
    },
    sectionLabel: {
      fontSize: 12,
      fontWeight: '600' as const,
      letterSpacing: 0.9,
      textTransform: 'uppercase' as const,
    },
    rowTitle: {
      fontSize: 16,
      fontWeight: '500' as const,
      lineHeight: 22,
    },
    body: {
      fontSize: 15,
      fontWeight: '400' as const,
      lineHeight: 22,
    },
    caption: {
      fontSize: 13,
      fontWeight: '400' as const,
      lineHeight: 18,
    },
    tabularNums: {
      fontVariant: ['tabular-nums' as const],
    },
  },
} as const;

// ─── Premium Dark Theme (Legacy Compat) ────────
export const DarkThemeColors = {
  background: '#090e1a',         // Deep midnight obsidian background
  surface: '#101a2e',            // Deep navy surface for cards and panels
  surfaceElevated: '#16233d',    // Elevated card / modal background
  surfaceBorder: '#1c2d4c',      // Subtle clean border
  primary: '#2b6cb0',            // Vibrant royal navy blue
  primaryLight: '#3182ce',       // Light interactive blue
  primarySubtle: 'rgba(43, 108, 176, 0.22)',
  accentGold: '#d4af37',         // Warm reverent church gold accent
  accentGoldSubtle: 'rgba(212, 175, 55, 0.16)',
  textPrimary: '#f0f4fc',        // Crisp readable off-white
  textSecondary: '#94a7c6',      // Elegant muted secondary text
  textMuted: '#627694',          // Soft placeholder / hint text
  textWhite: '#ffffff',
  inputBackground: '#0b1322',
  inputBorder: '#1c2d4c',
  inputFocusBorder: '#3182ce',
  success: '#10b981',
  successSubtle: 'rgba(16, 185, 129, 0.16)',
  danger: '#ef4444',
  dangerSubtle: 'rgba(239, 68, 68, 0.16)',
  overlay: 'rgba(5, 10, 20, 0.78)',
};

// ─── App Theme ────────────────────────────────
export const AppColors = {
  primary: '#2b6cb0',
  primaryLight: '#16233d',
  background: '#090e1a',
  cardBackground: '#101a2e',
  textDark: '#f0f4fc',
  textMedium: '#94a7c6',
  textLight: '#627694',
  textWhite: '#ffffff',
  textWhiteSoft: '#cce0ff',
  success: '#10b981',
  danger: '#ef4444',
  border: '#1c2d4c',
  shadow: '#000000',
};

export const AppSpacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

export const AppBorderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  full: 999,
};

export const AppFontSize = {
  xs: 11,
  sm: 13,
  md: 15,
  lg: 17,
  xl: 20,
  xxl: 24,
};

export const AppShadow = {
  small: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  medium: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
  },
};