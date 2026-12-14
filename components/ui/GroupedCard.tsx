import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Theme } from '@/constants/theme';

interface GroupedCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function GroupedCard({ children, style }: GroupedCardProps) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export type BadgeTone = 'accent' | 'warning' | 'success' | 'danger';

interface ListRowProps {
  title: string;
  subtitle?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
  leading?: React.ReactNode;
  badgeText?: string;
  badgeTone?: BadgeTone;
  trailing?: React.ReactNode;
  showChevron?: boolean;
  isLast?: boolean;
  onPress?: () => void;
  disabled?: boolean;
}

const BADGE_STYLES: Record<BadgeTone, { bg: string; text: string }> = {
  accent: { bg: Theme.colors.accentSoft, text: Theme.colors.accent },
  warning: { bg: Theme.colors.warningSoft, text: Theme.colors.warning },
  success: { bg: Theme.colors.successSoft, text: Theme.colors.success },
  danger: { bg: Theme.colors.dangerSoft, text: Theme.colors.danger },
};

export function ListRow({
  title,
  subtitle,
  icon,
  iconColor = Theme.colors.textSecondary,
  leading,
  badgeText,
  badgeTone = 'accent',
  trailing,
  showChevron = false,
  isLast = false,
  onPress,
  disabled = false,
}: ListRowProps) {
  const badgeStyle = BADGE_STYLES[badgeTone];

  const content = (
    <View style={styles.rowInner}>
      {leading ? (
        <View style={styles.leadingWrap}>{leading}</View>
      ) : icon ? (
        <View style={styles.iconWell}>
          <Ionicons name={icon} size={19} color={iconColor} />
        </View>
      ) : null}

      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      <View style={styles.trailingCluster}>
        {badgeText ? (
          <View style={[styles.badge, { backgroundColor: badgeStyle.bg }]}>
            <Text style={[styles.badgeText, { color: badgeStyle.text }]}>{badgeText}</Text>
          </View>
        ) : null}
        {trailing}
        {showChevron ? (
          <Ionicons name="chevron-forward" size={18} color={Theme.colors.textMuted} />
        ) : null}
      </View>
    </View>
  );

  return (
    <View>
      {onPress ? (
        <Pressable
          onPress={onPress}
          disabled={disabled}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.rowPressable,
            pressed && !disabled && styles.rowPressed,
            disabled && styles.rowDisabled,
          ]}
        >
          {content}
        </Pressable>
      ) : (
        <View style={styles.rowPressable}>{content}</View>
      )}
      {!isLast ? <View style={styles.divider} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Theme.colors.surface,
    borderRadius: Theme.radius.lg,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    overflow: 'hidden',
  },
  rowPressable: {
    minHeight: 56,
    paddingHorizontal: Theme.spacing.lg,
    paddingVertical: Theme.spacing.md,
    justifyContent: 'center',
  },
  rowPressed: {
    backgroundColor: Theme.colors.surfaceElevated,
  },
  rowDisabled: {
    opacity: 0.55,
  },
  rowInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Theme.spacing.md,
  },
  leadingWrap: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconWell: {
    width: 36,
    height: 36,
    borderRadius: Theme.radius.sm,
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    ...Theme.typography.rowTitle,
    color: Theme.colors.textPrimary,
  },
  subtitle: {
    ...Theme.typography.caption,
    color: Theme.colors.textSecondary,
    marginTop: 2,
  },
  trailingCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Theme.spacing.sm,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Theme.radius.full,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  divider: {
    height: 1,
    backgroundColor: Theme.colors.border,
    marginLeft: Theme.spacing.lg,
  },
});
