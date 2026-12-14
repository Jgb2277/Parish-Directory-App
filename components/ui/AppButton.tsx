import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  ViewStyle,
} from 'react-native';
import { Theme } from '@/constants/theme';

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
type ButtonSize = 'md' | 'sm';

interface AppButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
}

const VARIANT_CONFIG: Record<
  ButtonVariant,
  { bg: string; pressedBg: string; borderColor?: string; textColor: string }
> = {
  primary: {
    bg: Theme.colors.primaryBg,
    pressedBg: '#D8D1C2',
    textColor: Theme.colors.primaryText,
  },
  secondary: {
    bg: Theme.colors.surfaceElevated,
    pressedBg: '#272D38',
    borderColor: Theme.colors.borderStrong,
    textColor: Theme.colors.textPrimary,
  },
  danger: {
    bg: Theme.colors.dangerSoft,
    pressedBg: 'rgba(200, 90, 84, 0.24)',
    borderColor: 'rgba(200, 90, 84, 0.35)',
    textColor: Theme.colors.danger,
  },
  ghost: {
    bg: 'transparent',
    pressedBg: Theme.colors.surfaceElevated,
    textColor: Theme.colors.textSecondary,
  },
};

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  disabled = false,
  fullWidth = false,
  style,
}: AppButtonProps) {
  const cfg = VARIANT_CONFIG[variant];
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.base,
        size === 'sm' ? styles.sizeSm : styles.sizeMd,
        fullWidth && styles.fullWidth,
        {
          backgroundColor: pressed && !isDisabled ? cfg.pressedBg : cfg.bg,
          borderWidth: cfg.borderColor ? 1 : 0,
          borderColor: cfg.borderColor,
        },
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={cfg.textColor} />
      ) : (
        <>
          {icon ? (
            <Ionicons
              name={icon}
              size={size === 'sm' ? 16 : 18}
              color={cfg.textColor}
            />
          ) : null}
          <Text
            style={[
              size === 'sm' ? styles.labelSm : styles.labelMd,
              { color: cfg.textColor },
            ]}
          >
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Theme.spacing.sm,
    borderRadius: Theme.radius.md,
  },
  sizeMd: {
    minHeight: 50,
    paddingHorizontal: Theme.spacing.xl,
  },
  sizeSm: {
    minHeight: 44,
    paddingHorizontal: Theme.spacing.lg,
  },
  fullWidth: {
    width: '100%',
  },
  labelMd: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 0.1,
  },
  labelSm: {
    fontSize: 14,
    fontWeight: '600',
  },
  disabled: {
    opacity: 0.55,
  },
});
