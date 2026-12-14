import { Stack, useRouter } from 'expo-router';
import { collection, getDocs, orderBy, query } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GroupedCard, ListRow } from '@/components/ui/GroupedCard';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StateMessage } from '@/components/ui/StateMessage';
import { Theme } from '@/constants/theme';
import { db } from '../firebaseConfig';
import { extractOrderNumber, sortWards } from '../utils/sort';

export default function DirectoryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [wards, setWards] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    fetchWards();
  }, []);

  async function fetchWards() {
    setLoadError(null);
    setLoading(true);
    try {
      const q = query(collection(db, 'wards'), orderBy('order'));
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      setWards(sortWards(data));
    } catch (error: any) {
      console.warn('Error fetching wards:', error?.code, error?.message, error);
      setLoadError(error?.message || 'Failed to load wards.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />

      <ScreenHeader
        title="Parish Directory"
        subtitle="Select a ward"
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
            title="Unable to Load Wards"
            message={loadError}
            actionLabel="Retry"
            onAction={fetchWards}
          />
        ) : wards.length === 0 ? (
          <StateMessage
            icon="map-outline"
            title="No Wards Found"
            message="Parish wards will appear here once added by an administrator."
          />
        ) : (
          <GroupedCard>
            {wards.map((ward, index) => {
              const num = extractOrderNumber(ward.order, ward.name);
              const badgeText = Number.isFinite(num) ? String(num) : '•';

              return (
                <ListRow
                  key={ward.id}
                  title={ward.name}
                  subtitle="View units"
                  showChevron
                  isLast={index === wards.length - 1}
                  leading={
                    <View style={styles.numberWell}>
                      <Text style={styles.numberWellText}>{badgeText}</Text>
                    </View>
                  }
                  onPress={() =>
                    router.push(
                      `/units?wardId=${ward.id}&wardName=${encodeURIComponent(ward.name)}`
                    )
                  }
                />
              );
            })}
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
  numberWell: {
    width: 36,
    height: 36,
    borderRadius: Theme.radius.md,
    backgroundColor: Theme.colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberWellText: {
    fontSize: 14,
    fontWeight: '600',
    color: Theme.colors.accent,
    ...Theme.typography.tabularNums,
  },
});
