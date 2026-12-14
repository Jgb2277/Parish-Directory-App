import { useRouter } from 'expo-router';
import { collection, getDocs, orderBy, query } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ImageBackground, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DarkThemeColors } from '../constants/theme';
import { db } from '../firebaseConfig';
import { sortWards } from '../utils/sort';

export default function DirectoryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [wards, setWards] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchWards();
  }, []);

  async function fetchWards() {
    try {
      const q = query(collection(db, 'wards'), orderBy('order'));
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setWards(sortWards(data));
    } catch (error) {
      console.log('Error fetching wards:', error);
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
      <ImageBackground
        source={require('../assets/images/header.png')}
        style={[styles.header, { paddingTop: Math.max(insets.top, 20) + 52 }]}
        imageStyle={styles.headerImage}
      >
        <View style={styles.headerOverlay} />
        <View style={styles.headerContent}>
          <Text style={styles.title}>Parish Directory</Text>
          <Text style={styles.subtitle}>Select your Ward</Text>
        </View>
      </ImageBackground>

      {loading ? (
        <ActivityIndicator size="large" color={DarkThemeColors.primaryLight} style={{ marginTop: 40 }} />
      ) : wards.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>No wards found</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {wards.map((ward) => (
            <TouchableOpacity
              key={ward.id}
              style={styles.card}
              onPress={() => router.push(`/units?wardId=${ward.id}&wardName=${encodeURIComponent(ward.name)}`)}
              activeOpacity={0.75}
            >
              <View style={styles.cardLeft}>
                <View style={styles.iconWrap}>
                  <Text style={styles.iconText}>📍</Text>
                </View>
                <View style={styles.cardTextWrap}>
                  <Text style={styles.wardName} numberOfLines={1}>{ward.name}</Text>
                  <Text style={styles.wardSub}>Tap to view units</Text>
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
    paddingBottom: 28,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 190,
    overflow: 'hidden',
  },
  headerImage: {
    resizeMode: 'cover',
    transform: [{ scale: 1.05 }],
  },
  headerOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(5, 10, 20, 0.55)',
  },
  headerContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: DarkThemeColors.textWhite,
    fontSize: 24,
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
  wardName: {
    fontSize: 16,
    fontWeight: '700',
    color: DarkThemeColors.textPrimary,
  },
  wardSub: {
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
