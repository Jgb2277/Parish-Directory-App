import { useRouter, useLocalSearchParams } from 'expo-router';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DarkThemeColors } from '../constants/theme';
import { db } from '../firebaseConfig';
import { sortFamiliesAlphabetical } from '../utils/sort';

export default function FamiliesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { unitId, unitName, wardName } = useLocalSearchParams();
  const [families, setFamilies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const displayUnitName = typeof unitName === 'string' ? decodeURIComponent(unitName) : (unitName || 'Unit');
  const displayWardName = typeof wardName === 'string' ? decodeURIComponent(wardName) : (wardName || '');

  useEffect(() => {
    fetchFamilies();
  }, []);

  async function fetchFamilies() {
    try {
      const id = Array.isArray(unitId) ? unitId[0] : unitId;

      const q = query(
        collection(db, 'families'),
        where('unitId', '==', id)
      );

      const snapshot = await getDocs(q);

      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      setFamilies(sortFamiliesAlphabetical(data));

    } catch (error) {
      console.log('FAMILY ERROR:', error);
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 24 }}
      showsVerticalScrollIndicator={false}
    >
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 20) + 52 }]}>
        <Text style={styles.title} numberOfLines={1}>{displayUnitName}</Text>
        {displayWardName ? (
          <Text style={styles.subtitle} numberOfLines={1}>{displayWardName}</Text>
        ) : null}
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={DarkThemeColors.primaryLight} style={{ marginTop: 40 }} />
      ) : families.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>No families registered in this unit</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {families.map((family) => (
            <TouchableOpacity
              key={family.id}
              style={styles.card}
              onPress={() => router.push(`/familydetail?familyId=${family.id}&familyName=${encodeURIComponent(family.familyName)}`)}
              activeOpacity={0.75}
            >
              <View style={styles.cardLeft}>
                <View style={styles.iconWrap}>
                  <Text style={styles.iconText}>👨‍👩‍👧</Text>
                </View>
                <View style={styles.cardTextWrap}>
                  <Text style={styles.familyName} numberOfLines={1}>{family.familyName}</Text>
                  {family.houseName ? (
                    <Text style={styles.houseName} numberOfLines={1}>{family.houseName}</Text>
                  ) : null}
                </View>
              </View>

              <View style={styles.cardRight}>
                <View style={styles.memberBadge}>
                  <Text style={styles.memberBadgeText}>{family.memberCount ?? 0} {Number(family.memberCount) === 1 ? 'member' : 'members'}</Text>
                </View>
                <Text style={styles.arrow}>›</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: DarkThemeColors.background,
  },
  header: {
    backgroundColor: '#0a1628',
    paddingBottom: 24,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: DarkThemeColors.surfaceBorder,
  },
  title: {
    color: DarkThemeColors.textWhite,
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  subtitle: {
    color: '#93c5fd',
    fontSize: 14,
    marginTop: 4,
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  list: {
    padding: 16,
    gap: 10,
  },
  card: {
    backgroundColor: DarkThemeColors.surface,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  cardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    paddingRight: 10,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: DarkThemeColors.surfaceElevated,
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconText: {
    fontSize: 18,
  },
  cardTextWrap: {
    flex: 1,
  },
  familyName: {
    fontSize: 16,
    fontWeight: '700',
    color: DarkThemeColors.textPrimary,
  },
  houseName: {
    fontSize: 12,
    color: DarkThemeColors.textSecondary,
    marginTop: 2,
  },
  cardRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  memberBadge: {
    backgroundColor: DarkThemeColors.surfaceElevated,
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  memberBadgeText: {
    fontSize: 12,
    color: DarkThemeColors.primaryLight,
    fontWeight: '600',
  },
  arrow: {
    fontSize: 22,
    color: DarkThemeColors.textMuted,
    fontWeight: '300',
  },
  emptyState: {
    alignItems: 'center',
    padding: 30,
  },
  emptyText: {
    color: DarkThemeColors.textMuted,
    fontSize: 15,
  },
});
