import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { collection, getDocs, orderBy, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '../components/ui/AppButton';
import { GroupedCard, ListRow } from '../components/ui/GroupedCard';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { SectionHeader } from '../components/ui/SectionHeader';
import { StateMessage } from '../components/ui/StateMessage';
import { DEFAULT_CHURCH_ID } from '../constants/church';
import { Theme } from '../constants/theme';
import { auth, db } from '../firebaseConfig';
import { useIsAdmin } from '../hooks/useIsAdmin';
import { sortByOrderThenName } from '../utils/sort';

interface HelpContact {
  id: string;
  designation: string;
  phone: string;
  order: number;
}

export default function HelpScreen() {
  const { isAdmin } = useIsAdmin();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [contacts, setContacts] = useState<HelpContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    fetchContacts();
  }, []);

  async function fetchContacts() {
    if (!auth.currentUser) {
      setLoading(false);
      return;
    }
    setLoadError(null);
    setLoading(true);
    try {
      const q = query(
        collection(db, 'helpContacts'),
        where('churchId', '==', DEFAULT_CHURCH_ID),
        orderBy('order')
      );
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data(),
      })) as HelpContact[];
      setContacts(sortByOrderThenName(data));
    } catch (error: any) {
      if (!auth.currentUser || error?.code === 'permission-denied') return;
      console.warn('Error fetching contacts:', error?.code, error?.message, error);
      setLoadError(error?.message || 'Failed to load parish contacts.');
    } finally {
      setLoading(false);
    }
  }

  async function callPhone(phone: string) {
    if (!phone) {
      Alert.alert('No Number', 'No phone number is available for this contact.');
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
          `Direct phone dialer is unavailable on this device.\n\nParish Number: ${phone}`
        );
      }
    } catch {
      try {
        await Linking.openURL(url);
      } catch {
        Alert.alert('Phone Call', `Unable to make phone call to ${phone}`);
      }
    }
  }

  const primaryParishContact =
    contacts.find(c => /parish\s*office/i.test(c.designation)) ||
    (contacts.length > 0 ? contacts[0] : null);

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader
        title="Need Help?"
        subtitle="Parish office & pastoral support"
        showBack
        rightAction={
          isAdmin ? (
            <Pressable
              onPress={() => router.push('/adminscreens/managecontacts' as any)}
              style={({ pressed }) => [styles.headerPill, pressed && styles.pressedOpacity]}
              hitSlop={6}
            >
              <Ionicons name="settings-outline" size={15} color={Theme.colors.accent} />
              <Text style={styles.headerPillText}>Manage</Text>
            </Pressable>
          ) : undefined
        }
      />

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={Theme.colors.accent} />
        </View>
      ) : (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, 20) + 24 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {loadError ? (
            <StateMessage
              icon="alert-circle-outline"
              tone="error"
              title="Couldn't load parish contacts"
              message={loadError}
              actionLabel="Retry"
              onAction={fetchContacts}
            />
          ) : (
            <>
              {primaryParishContact && (
                <GroupedCard style={styles.featuredCard}>
                  <View style={styles.featuredTop}>
                    <View style={styles.featuredIconWell}>
                      <Ionicons name="call-outline" size={22} color={Theme.colors.accent} />
                    </View>
                    <View style={styles.featuredTextCol}>
                      <Text style={styles.featuredEyebrow}>PRIMARY PARISH OFFICE</Text>
                      <Text style={styles.featuredTitle}>{primaryParishContact.designation}</Text>
                      <Text style={styles.featuredPhone}>{primaryParishContact.phone}</Text>
                    </View>
                  </View>
                  <AppButton
                    label="Call Parish Office"
                    icon="call-outline"
                    onPress={() => callPhone(primaryParishContact.phone)}
                    fullWidth
                  />
                </GroupedCard>
              )}

              <SectionHeader title="Parish Contacts" count={contacts.length} />
              {contacts.length === 0 ? (
                <StateMessage
                  icon="call-outline"
                  tone="neutral"
                  title="No parish contacts listed"
                  message="Contact numbers will appear here once added by the parish office."
                />
              ) : (
                <GroupedCard>
                  {contacts.map((contact, idx) => (
                    <ListRow
                      key={contact.id}
                      title={contact.designation}
                      subtitle={contact.phone}
                      icon="call-outline"
                      iconColor={Theme.colors.success}
                      onPress={() => callPhone(contact.phone)}
                      trailing={
                        <Pressable
                          onPress={() => callPhone(contact.phone)}
                          style={({ pressed }) => [
                            styles.callCircle,
                            pressed && styles.pressedOpacity,
                          ]}
                          accessibilityLabel={`Call ${contact.designation}`}
                        >
                          <Ionicons name="call-outline" size={18} color={Theme.colors.success} />
                        </Pressable>
                      }
                      isLast={idx === contacts.length - 1}
                    />
                  ))}
                </GroupedCard>
              )}

              <View style={styles.footerNote}>
                <Ionicons
                  name="information-circle-outline"
                  size={16}
                  color={Theme.colors.textMuted}
                />
                <Text style={styles.footerNoteText}>
                  Tap any contact above to open your phone dialer.
                </Text>
              </View>
            </>
          )}
        </ScrollView>
      )}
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
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    paddingHorizontal: Theme.spacing.lg,
    paddingTop: Theme.spacing.md,
  },
  headerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: Theme.radius.full,
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.borderStrong,
  },
  headerPillText: {
    color: Theme.colors.accent,
    fontSize: 13,
    fontWeight: '600',
  },
  pressedOpacity: {
    opacity: 0.72,
  },
  featuredCard: {
    padding: Theme.spacing.lg,
    marginBottom: Theme.spacing.xl,
  },
  featuredTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Theme.spacing.md,
    marginBottom: Theme.spacing.lg,
  },
  featuredIconWell: {
    width: 48,
    height: 48,
    borderRadius: Theme.radius.md,
    backgroundColor: Theme.colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featuredTextCol: {
    flex: 1,
  },
  featuredEyebrow: {
    color: Theme.colors.accent,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  featuredTitle: {
    color: Theme.colors.textPrimary,
    fontSize: 18,
    fontWeight: '600',
  },
  featuredPhone: {
    color: Theme.colors.textSecondary,
    fontSize: 15,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  callCircle: {
    width: 44,
    height: 44,
    borderRadius: Theme.radius.full,
    backgroundColor: Theme.colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: Theme.spacing.lg,
  },
  footerNoteText: {
    color: Theme.colors.textMuted,
    fontSize: 13,
  },
});
