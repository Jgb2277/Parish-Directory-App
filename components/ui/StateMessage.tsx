import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Theme } from '@/constants/theme';
import { AppButton } from './AppButton';

interface StateMessageProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  message?: string;
  tone?: 'neutral' | 'error' | 'accent';
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function StateMessage({
  icon,
  title,
  message,
  tone = 'neutral',
  actionLabel,
  onAction,
  style,
}: StateMessageProps) {
  const iconBg =
    tone === 'error'
      ? Theme.colors.dangerSoft
      : tone === 'accent'
        ? Theme.colors.accentSoft
        : Theme.colors.surfaceElevated;

  const iconColor =
    tone === 'error'
      ? Theme.colors.danger
      : tone === 'accent'
        ? Theme.colors.accent
        : Theme.colors.textSecondary;

  return (
    <View style={[styles.card, style]}>
      <View style={[styles.iconCircle, { backgroundColor: iconBg }]}>
        <Ionicons name={icon} size={22} color={iconColor} />
      </View>
      <Text style={styles.title}>{title}</Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      {actionLabel && onAction ? (
        <AppButton
          label={actionLabel}
          onPress={onAction}
          variant="secondary"
          size="sm"
          style={styles.actionBtn}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Theme.colors.surface,
    borderRadius: Theme.radius.lg,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    paddingHorizontal: Theme.spacing.xl,
    paddingVertical: Theme.spacing.xl,
    alignItems: 'center',
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Theme.spacing.md,
  },
  title: {
    ...Theme.typography.rowTitle,
    color: Theme.colors.textPrimary,
    textAlign: 'center',
  },
  message: {
    ...Theme.typography.caption,
    color: Theme.colors.textSecondary,
    textAlign: 'center',
    marginTop: Theme.spacing.xs,
    lineHeight: 19,
  },
  actionBtn: {
    marginTop: Theme.spacing.lg,
  },
});
