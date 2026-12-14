import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GroupedCard, ListRow } from '@/components/ui/GroupedCard';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StateMessage } from '@/components/ui/StateMessage';
import { Theme } from '@/constants/theme';
import { db } from '../firebaseConfig';
import { sortUnits } from '../utils/sort';

export default function UnitsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { wardId, wardName } = useLocalSearchParams();
  const [units, setUnits] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const rawWardName = Array.isArray(wardName) ? wardName[0] : wardName;
  const displayWardName =
    typeof rawWardName === 'string'
      ? decodeURIComponent(rawWardName)
      : rawWardName || 'Units';

  useEffect(() => {
    fetchUnits();
  }, []);

  async function fetchUnits() {
    setLoadError(null);
    setLoading(true);
    try {
      const q = query(
        collection(db, 'units'),
        where('wardId', '==', wardId as string)
      );
      const snapshot = await getDocs(q);

      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      setUnits(sortUnits(data));
    } catch (error: any) {
      console.warn('Error fetching units:', error?.code, error?.message, error);
      setLoadError(error?.message || 'Failed to load units.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />

      <ScreenHeader
        title={displayWardName || 'Units'}
        subtitle="Select a unit"
        showBack
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, Theme.spacing.lg) + 20 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {loading ? (
          <View style={styles.centerLoader}>
            <ActivityIndicator size="large" color={Theme.colors.accent} />
          </View>
        ) : loadError ? (
          <StateMessage
            tone="error"
            icon="alert-circle-outline"
            title="Unable to Load Units"
            message={loadError}
            actionLabel="Retry"
            onAction={fetchUnits}
          />
        ) : units.length === 0 ? (
          <StateMessage
            icon="layers-outline"
            title="No Units Found"
            message="No prayer units are currently listed under this ward."
          />
        ) : (
          <GroupedCard>
            {units.map((unit, index) => (
              <ListRow
                key={unit.id}
                title={unit.name}
                subtitle="View families"
                icon="layers-outline"
                iconColor={Theme.colors.accent}
                showChevron
                isLast={index === units.length - 1}
                onPress={() =>
                  router.push(
                    `/families?unitId=${unit.id}&unitName=${encodeURIComponent(unit.name)}&wardId=${wardId}&wardName=${encodeURIComponent(displayWardName)}`
                  )
                }
              />
            ))}
          </GroupedCard>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Theme.colors.bg,
  },
  container: {
    flex: 1,
    backgroundColor: Theme.colors.bg,
  },
  content: {
    padding: Theme.spacing.lg,
  },
  centerLoader: {
    paddingVertical: Theme.spacing.xxl,
    alignItems: 'center',
  },
});
