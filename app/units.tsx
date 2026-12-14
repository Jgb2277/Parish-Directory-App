import { useRouter, useLocalSearchParams } from 'expo-router';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DarkThemeColors } from '../constants/theme';
import { db } from '../firebaseConfig';
import { sortUnits } from '../utils/sort';

export default function UnitsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { wardId, wardName } = useLocalSearchParams();
  const [units, setUnits] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const rawWardName = Array.isArray(wardName) ? wardName[0] : wardName;
  const displayWardName = typeof rawWardName === 'string' ? decodeURIComponent(rawWardName) : (rawWardName || 'Ward');

  useEffect(() => {
    fetchUnits();
  }, []);

  async function fetchUnits() {
    try {
      const q = query(
        collection(db, 'units'),
        where('wardId', '==', wardId as string)
      );
      const snapshot = await getDocs(q);

      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      setUnits(sortUnits(data));
    } catch (error) {
      console.log('Error fetching units:', error);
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
        <Text style={styles.title} numberOfLines={1}>{displayWardName}</Text>
        <Text style={styles.subtitle}>Select your Unit</Text>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={DarkThemeColors.primaryLight} style={{ marginTop: 40 }} />
      ) : units.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>No units found in this ward</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {units.map((unit) => (
            <TouchableOpacity
              key={unit.id}
              style={styles.card}
              onPress={() => router.push(`/families?unitId=${unit.id}&unitName=${encodeURIComponent(unit.name)}&wardId=${wardId}&wardName=${encodeURIComponent(displayWardName)}`)}
              activeOpacity={0.75}
            >
              <View style={styles.cardLeft}>
                <View style={styles.iconWrap}>
                  <Text style={styles.iconText}>🏘️</Text>
                </View>
                <View style={styles.cardTextWrap}>
                  <Text style={styles.unitName} numberOfLines={1}>{unit.name}</Text>
                  <Text style={styles.unitSub}>Tap to view families</Text>
                </View>
              </View>
              <Text style={styles.arrow}>›</Text>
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
    paddingRight: 8,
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
  unitName: {
    fontSize: 16,
    fontWeight: '700',
    color: DarkThemeColors.textPrimary,
  },
  unitSub: {
    fontSize: 12,
    color: DarkThemeColors.textSecondary,
    marginTop: 2,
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
