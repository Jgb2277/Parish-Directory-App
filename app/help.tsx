import { useRouter } from 'expo-router';
import { collection, getDocs, orderBy, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DEFAULT_CHURCH_ID, PARISH_DEFAULT_PHONE } from '../constants/church';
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
        ...d.data()
      })) as HelpContact[];
      setContacts(sortByOrderThenName(data));
    } catch (error: any) {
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
        // Handled gracefully in simulator or tablet devices without dialer
        Alert.alert('Phone Call', `Direct phone dialer is unavailable on this device.\n\nParish Number: ${phone}`);
      }
    } catch {
      try {
        await Linking.openURL(url);
      } catch {
        Alert.alert('Phone Call', `Unable to make phone call to ${phone}`);
      }
    }
  }

  // Find designated Parish Office phone or first primary contact
  const primaryParishContact = contacts.find(c =>
    /parish\s*office/i.test(c.designation)
  ) || (contacts.length > 0 ? contacts[0] : null);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 24 }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >

      {/* Header */}
      <View style={styles.headerCard}>
        <Text style={styles.headerEmoji}>⛪</Text>
        <Text style={styles.headerTitle}>Need Help?</Text>
        <Text style={styles.headerSubtitle}>
          Contact the Parish Office for pastoral assistance and inquiries
        </Text>
      </View>

      {/* Featured Parish Phone Card (Phase 9) */}
      {primaryParishContact && (
        <View style={styles.featuredPhoneCard}>
          <View style={styles.featuredPhoneLeft}>
            <View style={styles.phoneIconWrap}>
              <Text style={styles.phoneEmoji}>📞</Text>
            </View>
            <View style={styles.featuredPhoneTexts}>
              <Text style={styles.featuredPhoneBadge}>DIRECT PARISH LINE</Text>
              <Text style={styles.featuredPhoneDesignation}>{primaryParishContact.designation}</Text>
              <Text style={styles.featuredPhoneNumber}>{primaryParishContact.phone}</Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.featuredCallButton}
            onPress={() => callPhone(primaryParishContact.phone)}
            activeOpacity={0.8}
          >
            <Text style={styles.featuredCallButtonText}>Call</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Admin Edit Button */}
      {isAdmin && (
        <TouchableOpacity
          style={styles.adminEditBtn}
          onPress={() => router.push('/adminscreens/managecontacts')}
          activeOpacity={0.8}
        >
          <Text style={styles.adminEditBtnText}>✏️ Manage Contacts</Text>
        </TouchableOpacity>
      )}

      {/* Contacts List */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>All Parish Contacts</Text>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#3b82f6" style={{ marginTop: 40 }} />
      ) : loadError ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>⚠️ {loadError}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={fetchContacts}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : contacts.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>No contacts added yet</Text>
          {isAdmin && (
            <Text style={styles.emptySubText}>
              Tap "Manage Contacts" above to configure parish numbers
            </Text>
          )}
        </View>
      ) : (
        <View style={styles.contactsList}>
          {contacts.map((contact) => (
            <View key={contact.id} style={styles.contactCard}>
              <View style={styles.contactInfo}>
                <Text style={styles.contactDesignation}>{contact.designation}</Text>
                <Text style={styles.contactPhone}>📞 {contact.phone}</Text>
              </View>
              <TouchableOpacity
                style={styles.callButton}
                onPress={() => callPhone(contact.phone)}
                activeOpacity={0.8}
              >
                <Text style={styles.callButtonText}>Call</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#090e1a',
  },
  headerCard: {
    backgroundColor: '#0d182b',
    margin: 16,
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1c2d4c',
  },
  headerEmoji: { fontSize: 44, marginBottom: 10 },
  headerTitle: { fontSize: 22, fontWeight: '800', color: '#f0f4fc', marginBottom: 6 },
  headerSubtitle: { fontSize: 14, color: '#94a7c6', textAlign: 'center', lineHeight: 20 },

  featuredPhoneCard: {
    backgroundColor: '#101a2e',
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 16,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1.5,
    borderColor: 'rgba(59, 130, 246, 0.4)',
    shadowColor: '#2b6cb0',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  featuredPhoneLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  phoneIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(59, 130, 246, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  phoneEmoji: {
    fontSize: 22,
  },
  featuredPhoneTexts: {
    flex: 1,
  },
  featuredPhoneBadge: {
    fontSize: 10,
    fontWeight: '800',
    color: '#d4af37',
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  featuredPhoneDesignation: {
    fontSize: 15,
    fontWeight: '700',
    color: '#f0f4fc',
    marginBottom: 2,
  },
  featuredPhoneNumber: {
    fontSize: 14,
    color: '#93c5fd',
    fontWeight: '600',
  },
  featuredCallButton: {
    backgroundColor: '#2b6cb0',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    shadowColor: '#2b6cb0',
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 3,
  },
  featuredCallButtonText: {
    color: 'white',
    fontWeight: '700',
    fontSize: 14,
  },

  adminEditBtn: {
    marginHorizontal: 16,
    marginBottom: 16,
    backgroundColor: '#101a2e',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1c2d4c',
  },
  adminEditBtnText: { color: '#93c5fd', fontWeight: '700', fontSize: 14 },

  sectionHeader: {
    paddingHorizontal: 20,
    marginTop: 4,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#f0f4fc',
    letterSpacing: 0.2,
  },

  emptyState: { alignItems: 'center', marginTop: 30, padding: 20 },
  emptyText: { fontSize: 16, color: '#94a7c6', marginBottom: 6 },
  emptySubText: { fontSize: 13, color: '#627694', textAlign: 'center' },

  contactsList: { paddingHorizontal: 16, gap: 10 },
  contactCard: {
    backgroundColor: '#101a2e',
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#1c2d4c',
  },
  contactInfo: { flex: 1, marginRight: 12 },
  contactDesignation: { fontSize: 15, fontWeight: '700', color: '#f0f4fc', marginBottom: 4 },
  contactPhone: { fontSize: 13, color: '#94a7c6' },
  callButton: {
    backgroundColor: '#1e3352',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2b6cb0',
  },
  callButtonText: { color: '#93c5fd', fontWeight: '700', fontSize: 13 },
  errorBox: {
    marginHorizontal: 16,
    marginTop: 12,
    padding: 16,
    borderRadius: 12,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: '#ef4444',
    alignItems: 'center',
    gap: 10,
  },
  errorText: { color: '#fca5a5', fontSize: 14, textAlign: 'center' },
  retryBtn: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryBtnText: { color: 'white', fontWeight: '700', fontSize: 13 },
});