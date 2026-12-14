import React from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Theme } from '@/constants/theme';

interface SectionHeaderProps {
  title: string;
  count?: number;
  rightLabel?: string;
  onRightPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function SectionHeader({
  title,
  count,
  rightLabel,
  onRightPress,
  style,
}: SectionHeaderProps) {
  return (
    <View style={[styles.container, style]}>
      <View style={styles.leftRow}>
        <Text style={styles.title}>{title}</Text>
        {typeof count === 'number' ? (
          <View style={styles.countPill}>
            <Text style={styles.countText}>{count}</Text>
          </View>
        ) : null}
      </View>

      {rightLabel && onRightPress ? (
        <Pressable
          onPress={onRightPress}
          hitSlop={10}
          style={({ pressed }) => [styles.rightBtn, pressed && { opacity: 0.7 }]}
        >
          <Text style={styles.rightLabel}>{rightLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Theme.spacing.sm,
    paddingHorizontal: 2,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Theme.spacing.sm,
  },
  title: {
    ...Theme.typography.sectionLabel,
    color: Theme.colors.textSecondary,
  },
  countPill: {
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Theme.radius.full,
  },
  countText: {
    fontSize: 11,
    fontWeight: '600',
    color: Theme.colors.textPrimary,
    ...Theme.typography.tabularNums,
  },
  rightBtn: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  rightLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: Theme.colors.accent,
  },
});
