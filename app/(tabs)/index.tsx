import { useRouter } from 'expo-router';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, getDocs, orderBy, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Image, ImageBackground, Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DEFAULT_CHURCH_ID } from '../../constants/church';
import { DarkThemeColors } from '../../constants/theme';
import { auth, db } from '../../firebaseConfig';
import { useIsAdmin } from '../../hooks/useIsAdmin';
import { sortByOrderThenName } from '../../utils/sort';

interface ChurchOfficial {
  id: string;
  name: string;
  designation: string;
  phone: string;
  photoUrl: string;
  order: number;
}

export default function HomeScreen() {
  const router = useRouter();
  const { isAdmin } = useIsAdmin();
  const insets = useSafeAreaInsets();
  const [officials, setOfficials] = useState<ChurchOfficial[]>([]);
  const [officialsLoading, setOfficialsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        fetchOfficials();
      } else {
        setOfficials([]);
        setOfficialsLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  async function fetchOfficials() {
    if (!auth.currentUser) {
      setOfficialsLoading(false);
      return;
    }
    setLoadError(null);
    setOfficialsLoading(true);
    try {
      const q = query(
        collection(db, 'churchOfficials'),
        where('churchId', '==', DEFAULT_CHURCH_ID),
        orderBy('order')
      );
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data()
      })) as ChurchOfficial[];
      setOfficials(sortByOrderThenName(data));
    } catch (error: any) {
      console.warn('Error fetching officials:', error?.code, error?.message, error);
      setLoadError(error?.message || 'Failed to load church officials.');
    } finally {
      setOfficialsLoading(false);
    }
  }

  async function callPhone(phone: string) {
    if (!phone) {
      Alert.alert('No Number', 'No phone number is available for this official.');
      return;
    }
    const cleanPhone = phone.replace(/[^0-9+]/g, '');
    const url = `tel:${cleanPhone}`;
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert('Phone Call', `Direct phone dialer is unavailable on this device.\n\nPhone: ${phone}`);
      }
    } catch {
      Alert.alert('Phone Call', `Unable to make phone call to ${phone}`);
    }
  }

  function renderOfficial({ item }: { item: ChurchOfficial }) {
    return (
      <View style={styles.officialCard}>
        {item.photoUrl ? (
          <Image source={{ uri: item.photoUrl }} style={styles.officialPhoto} />
        ) : (
          <View style={styles.officialAvatar}>
            <Text style={styles.officialAvatarText}>
              {item.name.charAt(0).toUpperCase()}
            </Text>
          </View>
        )}
        <Text style={styles.officialName} numberOfLines={2}>{item.name}</Text>
        <Text style={styles.officialDesignation} numberOfLines={1}>{item.designation}</Text>
        <TouchableOpacity
          style={styles.officialPhone}
          onPress={() => callPhone(item.phone)}
        >
          <Text style={styles.officialPhoneText}>📞 {item.phone}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const [imgLoading, setImgLoading] = useState(true);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 24 }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >

      {/* Church Header */}
      <ImageBackground
        source={require('../../assets/images/header.png')}
        style={[styles.header, { paddingTop: Math.max(insets.top, 20) + 24 }]}
        imageStyle={styles.headerImage}
        onLoadStart={() => setImgLoading(true)}
        onLoadEnd={() => setImgLoading(false)}
      >
        <View style={styles.headerOverlay} pointerEvents="none" />
        {imgLoading && <ActivityIndicator color="#ffffff" style={StyleSheet.absoluteFill as any} />}
        <Text style={styles.churchName}>Marth Mariam Forane Church</Text>
        <Text style={styles.location}>Thuruthy</Text>
      </ImageBackground>

      {/* Menu Buttons */}
      <View style={styles.menu}>

        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push('/directory')}
          activeOpacity={0.75}
        >
          <View style={styles.cardIconWrap}>
            <Text style={styles.cardIcon}>📖</Text>
          </View>
          <View style={styles.cardBody}>
            <Text style={styles.cardTitle}>Parish Directory</Text>
            <Text style={styles.cardSub}>Browse wards, units & families</Text>
          </View>
          <Text style={styles.cardArrow}>›</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push('/masstimings')}
          activeOpacity={0.75}
        >
          <View style={styles.cardIconWrap}>
            <Text style={styles.cardIcon}>⛪</Text>
          </View>
          <View style={styles.cardBody}>
            <Text style={styles.cardTitle}>Mass Timings</Text>
            <Text style={styles.cardSub}>Daily & weekly schedule</Text>
          </View>
          <Text style={styles.cardArrow}>›</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push('/events')}
          activeOpacity={0.75}
        >
          <View style={styles.cardIconWrap}>
            <Text style={styles.cardIcon}>📅</Text>
          </View>
          <View style={styles.cardBody}>
            <Text style={styles.cardTitle}>Events</Text>
            <Text style={styles.cardSub}>Upcoming parish events</Text>
          </View>
          <Text style={styles.cardArrow}>›</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push('/announcements')}
          activeOpacity={0.75}
        >
          <View style={styles.cardIconWrap}>
            <Text style={styles.cardIcon}>🔔</Text>
          </View>
          <View style={styles.cardBody}>
            <Text style={styles.cardTitle}>Announcements</Text>
            <Text style={styles.cardSub}>Notices & death announcements</Text>
          </View>
          <Text style={styles.cardArrow}>›</Text>
        </TouchableOpacity>

        {/* Only show Admin Panel to admin */}
        {isAdmin && (
          <TouchableOpacity
            style={[styles.card, styles.adminCard]}
            onPress={() => router.push('/admin')}
            activeOpacity={0.75}
          >
            <View style={[styles.cardIconWrap, styles.adminIconWrap]}>
              <Text style={styles.cardIcon}>⚙️</Text>
            </View>
            <View style={styles.cardBody}>
              <Text style={[styles.cardTitle, styles.adminText]}>Admin Panel</Text>
              <Text style={[styles.cardSub, styles.adminSubText]}>Manage parish data</Text>
            </View>
            <Text style={[styles.cardArrow, styles.adminText]}>›</Text>
          </TouchableOpacity>
        )}

      </View>

      {/* Church Officials Section */}
      <View style={styles.officialsSection}>
        <View style={styles.officialsSectionHeader}>
          <Text style={styles.officialsSectionTitle}>Church Officials</Text>
          {isAdmin && (
            <TouchableOpacity
              onPress={() => router.push('/adminscreens/manageofficials')}
            >
              <Text style={styles.editOfficialsBtn}>✏️ Edit</Text>
            </TouchableOpacity>
          )}
        </View>

        {officialsLoading ? (
          <ActivityIndicator color={DarkThemeColors.primaryLight} style={{ marginTop: 10 }} />
        ) : loadError ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>⚠️ {loadError}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={fetchOfficials}>
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : officials.length === 0 ? (
          <Text style={styles.noOfficialsText}>No officials added yet</Text>
        ) : (
          <FlatList
            data={officials}
            renderItem={renderOfficial}
            keyExtractor={(item) => item.id}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.officialsList}
            scrollEnabled={true}
          />
        )}
      </View>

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
    paddingBottom: 30,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'flex-end',
    minHeight: 220,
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
  churchName: {
    color: DarkThemeColors.textWhite,
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  location: {
    color: '#93c5fd',
    fontSize: 15,
    marginTop: 6,
    letterSpacing: 1,
  },
  menu: {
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
    shadowColor: '#000000',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cardIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: DarkThemeColors.surfaceElevated,
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
    justifyContent: 'center',
    alignItems: 'center',
  },
  adminIconWrap: {
    backgroundColor: 'rgba(212, 175, 55, 0.18)',
    borderColor: 'rgba(212, 175, 55, 0.3)',
  },
  cardIcon: {
    fontSize: 20,
  },
  cardBody: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 15,
    color: DarkThemeColors.textPrimary,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  cardSub: {
    fontSize: 12,
    color: DarkThemeColors.textSecondary,
    marginTop: 2,
  },
  cardArrow: {
    fontSize: 22,
    color: DarkThemeColors.textMuted,
    fontWeight: '300',
  },
  // Legacy — kept for admin card text compat
  cardText: {
    fontSize: 16,
    color: DarkThemeColors.textPrimary,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  adminCard: {
    backgroundColor: DarkThemeColors.surfaceElevated,
    borderWidth: 1,
    borderColor: DarkThemeColors.primary,
  },
  adminText: {
    color: DarkThemeColors.textWhite,
  },
  adminSubText: {
    color: '#93c5fd',
  },
  officialsSection: {
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 30,
  },
  officialsSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  officialsSectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: DarkThemeColors.textPrimary,
    letterSpacing: 0.3,
  },
  editOfficialsBtn: {
    fontSize: 14,
    color: DarkThemeColors.primaryLight,
    fontWeight: '600',
  },
  officialsList: {
    paddingRight: 10,
    gap: 12,
  },
  officialCard: {
    backgroundColor: DarkThemeColors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
    padding: 16,
    width: 150,
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  officialPhoto: {
    width: 72,
    height: 72,
    borderRadius: 36,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: DarkThemeColors.primaryLight,
  },
  officialAvatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: DarkThemeColors.surfaceElevated,
    borderWidth: 1,
    borderColor: DarkThemeColors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  officialAvatarText: {
    color: DarkThemeColors.textWhite,
    fontSize: 28,
    fontWeight: 'bold',
  },
  officialName: {
    fontSize: 13,
    fontWeight: '700',
    color: DarkThemeColors.textPrimary,
    textAlign: 'center',
    marginBottom: 3,
  },
  officialDesignation: {
    fontSize: 11,
    color: DarkThemeColors.textSecondary,
    textAlign: 'center',
    marginBottom: 8,
  },
  officialPhone: {
    backgroundColor: DarkThemeColors.surfaceElevated,
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  officialPhoneText: {
    fontSize: 11,
    color: DarkThemeColors.primaryLight,
    fontWeight: '600',
  },
  noOfficialsText: {
    color: DarkThemeColors.textMuted,
    fontSize: 14,
  },
  errorBox: {
    padding: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: '#ef4444',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  errorText: {
    color: '#fca5a5',
    fontSize: 13,
    flex: 1,
  },
  retryBtn: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  retryBtnText: {
    color: 'white',
    fontWeight: '700',
    fontSize: 12,
  },
});