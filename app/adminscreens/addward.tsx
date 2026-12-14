import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { addDoc, collection, getDocs, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '../../components/ui/AppButton';
import { GroupedCard } from '../../components/ui/GroupedCard';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { StateMessage } from '../../components/ui/StateMessage';
import { DEFAULT_CHURCH_ID } from '../../constants/church';
import { Theme } from '../../constants/theme';
import { db } from '../../firebaseConfig';
import { sortWards } from '../../utils/sort';

export default function AddWardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [wardNumber, setWardNumber] = useState(1);
  const [loading, setLoading] = useState(false);
  const [existingWards, setExistingWards] = useState<number[]>([]);
  const [loadingExisting, setLoadingExisting] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    fetchExistingWards();
  }, []);

  async function fetchExistingWards() {
    setLoadError(null);
    setLoadingExisting(true);
    try {
      const snapshot = await getDocs(collection(db, 'wards'));
      const sortedWards = sortWards(
        snapshot.docs.map(d => ({
          id: d.id,
          ...(d.data() as { name?: string; order?: number | string }),
        }))
      );
      const orders = sortedWards
        .map(w => w.order)
        .filter((o): o is number => typeof o === 'number');
      setExistingWards(orders);

      for (let i = 1; i <= 30; i++) {
        if (!orders.includes(i)) {
          setWardNumber(i);
          break;
        }
      }
    } catch (err: any) {
      console.error('Error checking existing wards:', err?.code, err?.message, err);
      setLoadError(err?.message || 'Failed to load existing wards.');
    } finally {
      setLoadingExisting(false);
    }
  }

  async function handleAddWard() {
    setLoading(true);

    try {
      const q = query(
        collection(db, 'wards'),
        where('order', '==', wardNumber)
      );

      const snapshot = await getDocs(q);

      if (!snapshot.empty) {
        Alert.alert(
          'Already Exists',
          `Ward ${wardNumber} already exists in the parish directory.`
        );
        return;
      }

      await addDoc(collection(db, 'wards'), {
        name: `Ward ${wardNumber}`,
        order: wardNumber,
        churchId: DEFAULT_CHURCH_ID,
        createdAt: new Date().toISOString(),
      });

      Alert.alert(
        'Success',
        `Ward ${wardNumber} added successfully.`,
        [{ text: 'OK', onPress: () => router.back() }]
      );
    } catch (error) {
      console.error('Error adding ward:', error);
      Alert.alert(
        'Error',
        error instanceof Error ? error.message : 'Failed to add ward. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader
        title="Add New Ward"
        subtitle="Create a parish ward"
        showBack
      />

      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 20) + 24 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <SectionHeader title="Ward Number (1–30)" />
        <GroupedCard style={styles.card}>
          <Text style={styles.helpText}>
            Select a ward number for Marth Mariam Forane Church directory.
          </Text>

          {loadingExisting ? (
            <View style={styles.loaderBox}>
              <ActivityIndicator size="small" color={Theme.colors.accent} />
            </View>
          ) : loadError ? (
            <StateMessage
              icon="alert-circle-outline"
              tone="error"
              title="Couldn't load wards"
              message={loadError}
              actionLabel="Retry"
              onAction={fetchExistingWards}
            />
          ) : (
            <View style={styles.grid}>
              {Array.from({ length: 30 }, (_, index) => index + 1).map((number) => {
                const alreadyExists = existingWards.includes(number);
                const isSelected = wardNumber === number;

                return (
                  <Pressable
                    key={number}
                    onPress={() => setWardNumber(number)}
                    style={({ pressed }) => [
                      styles.chip,
                      isSelected && styles.chipSelected,
                      alreadyExists && !isSelected && styles.chipExists,
                      pressed && styles.pressedOpacity,
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        isSelected && styles.chipTextSelected,
                        alreadyExists && !isSelected && styles.chipTextExists,
                      ]}
                    >
                      Ward {number}
                    </Text>
                    {alreadyExists && (
                      <Ionicons
                        name="checkmark-circle"
                        size={14}
                        color={isSelected ? Theme.colors.accent : Theme.colors.textMuted}
                      />
                    )}
                  </Pressable>
                );
              })}
            </View>
          )}
        </GroupedCard>

        <View style={styles.submitWrap}>
          <AppButton
            label={`Add Ward ${wardNumber}`}
            icon="add-outline"
            onPress={handleAddWard}
            loading={loading}
            disabled={loading || loadingExisting}
            fullWidth
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Theme.colors.bg,
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Theme.spacing.lg,
    paddingTop: Theme.spacing.md,
  },
  card: {
    padding: Theme.spacing.lg,
  },
  helpText: {
    color: Theme.colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: Theme.spacing.md,
  },
  loaderBox: {
    paddingVertical: Theme.spacing.xl,
    alignItems: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Theme.spacing.sm,
  },
  chip: {
    width: '31%',
    minHeight: 46,
    borderRadius: Theme.radius.md,
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 6,
  },
  chipSelected: {
    backgroundColor: Theme.colors.accentSoft,
    borderColor: Theme.colors.accent,
  },
  chipExists: {
    backgroundColor: Theme.colors.surfaceSubtle,
    opacity: 0.65,
  },
  chipText: {
    color: Theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  chipTextSelected: {
    color: Theme.colors.accent,
    fontWeight: '600',
  },
  chipTextExists: {
    color: Theme.colors.textMuted,
  },
  submitWrap: {
    marginTop: Theme.spacing.xl,
  },
  pressedOpacity: {
    opacity: 0.72,
  },
});
