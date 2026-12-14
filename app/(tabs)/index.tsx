import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, getDocs, orderBy, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GroupedCard, ListRow } from '@/components/ui/GroupedCard';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { StateMessage } from '@/components/ui/StateMessage';
import { Theme } from '@/constants/theme';
import { DEFAULT_CHURCH_ID } from '../../constants/church';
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

const SERVICE_TILES = [
  {
    title: 'Directory',
    subtitle: 'Wards & families',
    icon: 'people-outline' as const,
    iconColor: '#C9A75C',
    iconBg: 'rgba(201, 167, 92, 0.14)',
    route: '/directory' as const,
  },
  {
    title: 'Mass Timings',
    subtitle: 'Weekly schedule',
    icon: 'time-outline' as const,
    iconColor: '#5EA882',
    iconBg: 'rgba(94, 168, 130, 0.14)',
    route: '/masstimings' as const,
  },
  {
    title: 'Events',
    subtitle: 'Parish calendar',
    icon: 'calendar-outline' as const,
    iconColor: '#6B9BD2',
    iconBg: 'rgba(107, 155, 210, 0.14)',
    route: '/events' as const,
  },
  {
    title: 'Announcements',
    subtitle: 'Parish notices',
    icon: 'notifications-outline' as const,
    iconColor: '#D99B52',
    iconBg: 'rgba(217, 155, 82, 0.14)',
    route: '/announcements' as const,
  },
];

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
      const data = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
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
        Alert.alert(
          'Phone Call',
          `Direct phone dialer is unavailable on this device.\n\nPhone: ${phone}`
        );
      }
    } catch {
      Alert.alert('Phone Call', `Unable to make phone call to ${phone}`);
    }
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: Math.max(insets.top, Theme.spacing.md) + Theme.spacing.sm,
          paddingBottom: Math.max(insets.bottom, Theme.spacing.lg) + 20,
        },
      ]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* Lightweight Parish Identity Header */}
      <View style={styles.topHeader}>
        <Text style={styles.topEyebrow}>PARISH HOME</Text>
        <Text style={styles.topTitle}>Marth Mariam Forane Church</Text>
      </View>

      {/* Unobstructed Editorial Church Card */}
      <View style={styles.churchCard}>
        <Image
          source={require('../../assets/images/header.png')}
          style={styles.churchCardPhoto}
          resizeMode="cover"
        />
        <View style={styles.churchCardFooter}>
          <View style={styles.churchCardMeta}>
            <Text style={styles.churchCardLocation}>Thuruthy, Kottayam</Text>
            <Text style={styles.churchCardRite}>Syro-Malabar Catholic Parish</Text>
          </View>
          <View style={styles.locationBadge}>
            <Ionicons name="location-outline" size={18} color={Theme.colors.accent} />
          </View>
        </View>
      </View>

      {/* Parish Services */}
      <View style={styles.section}>
        <SectionHeader title="Parish Services" />

        <View style={styles.grid}>
          {SERVICE_TILES.map((tile) => (
            <Pressable
              key={tile.route}
              onPress={() => router.push(tile.route)}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.tileCard,
                pressed && styles.tileCardPressed,
              ]}
            >
              <View style={styles.tileTopRow}>
                <View style={[styles.tileIconWell, { backgroundColor: tile.iconBg }]}>
                  <Ionicons name={tile.icon} size={20} color={tile.iconColor} />
                </View>
                <Ionicons name="chevron-forward" size={15} color={Theme.colors.textMuted} />
              </View>
              <View>
                <Text style={styles.tileTitle} numberOfLines={1}>
                  {tile.title}
                </Text>
                <Text style={styles.tileSubtitle} numberOfLines={1}>
                  {tile.subtitle}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>

        <GroupedCard style={styles.helpRowCard}>
          <ListRow
            title="Need Help & Parish Office"
            subtitle="Emergency & parish contacts"
            icon="help-buoy-outline"
            iconColor={Theme.colors.textSecondary}
            showChevron
            isLast
            onPress={() => router.push('/help')}
          />
        </GroupedCard>
      </View>

      {/* Admin Console (Admins Only) */}
      {isAdmin ? (
        <View style={styles.section}>
          <GroupedCard>
            <ListRow
              title="Admin Console"
              subtitle="Manage directory, requests & content"
              icon="shield-checkmark-outline"
              iconColor={Theme.colors.accent}
              badgeText="Admin"
              badgeTone="accent"
              showChevron
              isLast
              onPress={() => router.push('/admin')}
            />
          </GroupedCard>
        </View>
      ) : null}

      {/* Parish Officials */}
      <View style={styles.section}>
        <SectionHeader
          title="Parish Officials"
          count={officials.length}
          rightLabel={isAdmin ? 'Manage' : undefined}
          onRightPress={
            isAdmin ? () => router.push('/adminscreens/manageofficials') : undefined
          }
        />

        {officialsLoading ? (
          <GroupedCard style={styles.loadingCard}>
            <ActivityIndicator size="small" color={Theme.colors.accent} />
          </GroupedCard>
        ) : loadError ? (
          <StateMessage
            tone="error"
            icon="alert-circle-outline"
            title="Unable to Load Officials"
            message={loadError}
            actionLabel="Retry"
            onAction={fetchOfficials}
          />
        ) : officials.length === 0 ? (
          <StateMessage
            icon="people-outline"
            title="No Officials Listed"
            message="Parish priests and office bearers will appear here once added."
          />
        ) : (
          <GroupedCard>
            {officials.map((official, index) => (
              <ListRow
                key={official.id}
                title={official.name}
                subtitle={official.designation}
                isLast={index === officials.length - 1}
                leading={
                  official.photoUrl ? (
                    <Image
                      source={{ uri: official.photoUrl }}
                      style={styles.officialPhoto}
                    />
                  ) : (
                    <View style={styles.officialAvatar}>
                      <Text style={styles.officialAvatarText}>
                        {official.name ? official.name.charAt(0).toUpperCase() : '?'}
                      </Text>
                    </View>
                  )
                }
                trailing={
                  <Pressable
                    onPress={() => callPhone(official.phone)}
                    hitSlop={4}
                    accessibilityRole="button"
                    accessibilityLabel={`Call ${official.name}`}
                    style={({ pressed }) => [
                      styles.callButton,
                      pressed && styles.callButtonPressed,
                    ]}
                  >
                    <Ionicons name="call-outline" size={18} color={Theme.colors.accent} />
                  </Pressable>
                }
              />
            ))}
          </GroupedCard>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Theme.colors.bg,
  },
  content: {
    paddingHorizontal: Theme.spacing.lg,
  },
  topHeader: {
    marginBottom: Theme.spacing.md,
    paddingHorizontal: 2,
  },
  topEyebrow: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.2,
    color: Theme.colors.accent,
    marginBottom: 3,
  },
  topTitle: {
    ...Theme.typography.screenTitle,
    color: Theme.colors.textPrimary,
  },
  churchCard: {
    backgroundColor: Theme.colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    overflow: 'hidden',
  },
  churchCardPhoto: {
    width: '100%',
    height: 185,
  },
  churchCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: Theme.colors.border,
    gap: Theme.spacing.md,
  },
  churchCardMeta: {
    flex: 1,
  },
  churchCardLocation: {
    fontSize: 15,
    fontWeight: '500',
    color: Theme.colors.textPrimary,
  },
  churchCardRite: {
    ...Theme.typography.caption,
    color: Theme.colors.textSecondary,
    marginTop: 2,
  },
  locationBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Theme.colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    marginTop: Theme.spacing.xl,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Theme.spacing.md,
  },
  tileCard: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: Theme.colors.surface,
    borderRadius: Theme.radius.lg,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    padding: Theme.spacing.lg,
    minHeight: 116,
    justifyContent: 'space-between',
  },
  tileCardPressed: {
    backgroundColor: Theme.colors.surfaceElevated,
  },
  tileTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: Theme.spacing.md,
  },
  tileIconWell: {
    width: 38,
    height: 38,
    borderRadius: Theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileTitle: {
    ...Theme.typography.rowTitle,
    color: Theme.colors.textPrimary,
  },
  tileSubtitle: {
    ...Theme.typography.caption,
    color: Theme.colors.textSecondary,
    marginTop: 2,
  },
  helpRowCard: {
    marginTop: Theme.spacing.md,
  },
  loadingCard: {
    paddingVertical: Theme.spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  officialPhoto: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: Theme.colors.borderStrong,
  },
  officialAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  officialAvatarText: {
    fontSize: 16,
    fontWeight: '600',
    color: Theme.colors.accent,
  },
  callButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  callButtonPressed: {
    backgroundColor: Theme.colors.accentSoft,
    borderColor: Theme.colors.accent,
  },
});
