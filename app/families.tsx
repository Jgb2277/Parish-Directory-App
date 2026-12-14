import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GroupedCard, ListRow } from '@/components/ui/GroupedCard';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StateMessage } from '@/components/ui/StateMessage';
import { Theme } from '@/constants/theme';
import { db } from '../firebaseConfig';
import { sortFamiliesAlphabetical } from '../utils/sort';

export default function FamiliesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { unitId, unitName, wardName } = useLocalSearchParams();
  const [families, setFamilies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const rawUnitName = Array.isArray(unitName) ? unitName[0] : unitName;
  const rawWardName = Array.isArray(wardName) ? wardName[0] : wardName;
  const displayUnitName =
    typeof rawUnitName === 'string' ? decodeURIComponent(rawUnitName) : 'Families';
  const displayWardName =
    typeof rawWardName === 'string' ? decodeURIComponent(rawWardName) : 'Parish families';

  useEffect(() => {
    fetchFamilies();
  }, []);

  async function fetchFamilies() {
    setLoadError(null);
    setLoading(true);
    try {
      const id = Array.isArray(unitId) ? unitId[0] : unitId;

      const q = query(
        collection(db, 'families'),
        where('unitId', '==', id)
      );

      const snapshot = await getDocs(q);

      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      setFamilies(sortFamiliesAlphabetical(data));
    } catch (error: any) {
      console.warn('FAMILY ERROR:', error?.code, error?.message, error);
      setLoadError(error?.message || 'Failed to load families.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />

      <ScreenHeader
        title={displayUnitName || 'Families'}
        subtitle={displayWardName || 'Parish families'}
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
            title="Unable to Load Families"
            message={loadError}
            actionLabel="Retry"
            onAction={fetchFamilies}
          />
        ) : families.length === 0 ? (
          <StateMessage
            icon="people-outline"
            title="No Families Registered"
            message="No families are currently registered in this unit."
          />
        ) : (
          <GroupedCard>
            {families.map((family, index) => {
              const count = Number(family.memberCount ?? 0);
              const memberText = `${count} ${count === 1 ? 'member' : 'members'}`;
              const subtitle = family.houseName
                ? `${family.houseName} · ${memberText}`
                : memberText;
              const initial = family.familyName
                ? String(family.familyName).trim().charAt(0).toUpperCase()
                : '?';

              return (
                <ListRow
                  key={family.id}
                  title={family.familyName}
                  subtitle={subtitle}
                  showChevron
                  isLast={index === families.length - 1}
                  leading={
                    family.photoUrl ? (
                      <Image
                        source={{ uri: family.photoUrl }}
                        style={styles.avatarImage}
                      />
                    ) : (
                      <View style={styles.avatarFallback}>
                        <Text style={styles.avatarInitial}>{initial}</Text>
                      </View>
                    )
                  }
                  onPress={() =>
                    router.push({
                      pathname: '/familydetail',
                      params: { familyId: family.id, familyName: family.familyName },
                    })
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
  avatarImage: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: Theme.colors.borderStrong,
  },
  avatarFallback: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 16,
    fontWeight: '600',
    color: Theme.colors.accent,
  },
});
