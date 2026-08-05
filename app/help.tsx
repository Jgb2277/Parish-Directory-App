import { useRouter } from 'expo-router';
import { collection, getDocs, orderBy, query } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { db } from '../firebaseConfig';
import { useIsAdmin } from '../hooks/useIsAdmin';

interface HelpContact {
  id: string;
  designation: string;
  phone: string;
  order: number;
}

export default function HelpScreen() {
  const { isAdmin } = useIsAdmin();
  const router = useRouter();
  const [contacts, setContacts] = useState<HelpContact[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchContacts();
  }, []);

  async function fetchContacts() {
    try {
      const q = query(
        collection(db, 'helpContacts'),
        orderBy('order')
      );
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data()
      })) as HelpContact[];
      setContacts(data);
    } catch (error) {
      console.log('Error fetching contacts:', error);
    } finally {
      setLoading(false);
    }
  }

  function callPhone(phone: string) {
    Linking.openURL(`tel:${phone}`);
  }

  return (
    <ScrollView style={styles.container}>

      {/* Header */}
      <View style={styles.headerCard}>
        <Text style={styles.headerEmoji}>⛪</Text>
        <Text style={styles.headerTitle}>Need Help?</Text>
        <Text style={styles.headerSubtitle}>
          Contact the Parish Office for any assistance
        </Text>
      </View>

      {/* Admin Edit Button */}
      {isAdmin && (
        <TouchableOpacity
          style={styles.adminEditBtn}
          onPress={() => router.push('/adminscreens/managecontacts')}
        >
          <Text style={styles.adminEditBtnText}>✏️ Manage Contacts</Text>
        </TouchableOpacity>
      )}

      {/* Contacts List */}
      {loading ? (
        <ActivityIndicator size="large" color="#1a4c8b" style={{ marginTop: 40 }} />
      ) : contacts.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>No contacts added yet</Text>
          {isAdmin && (
            <Text style={styles.emptySubText}>
              Tap "Manage Contacts" above to add contacts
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
  container: { flex: 1, backgroundColor: '#f5f7fa' },
  headerCard: {
    backgroundColor: '#1a4c8b',
    margin: 15,
    borderRadius: 16,
    padding: 25,
    alignItems: 'center',
  },
  headerEmoji: { fontSize: 48, marginBottom: 12 },
  headerTitle: { fontSize: 22, fontWeight: 'bold', color: 'white', marginBottom: 8 },
  headerSubtitle: { fontSize: 14, color: '#cce0ff', textAlign: 'center', lineHeight: 20 },
  adminEditBtn: {
    marginHorizontal: 15,
    marginBottom: 10,
    backgroundColor: '#eef3fb',
    padding: 12,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1a4c8b',
  },
  adminEditBtnText: { color: '#1a4c8b', fontWeight: '600', fontSize: 14 },
  emptyState: { alignItems: 'center', marginTop: 40, padding: 20 },
  emptyText: { fontSize: 16, color: '#888', marginBottom: 8 },
  emptySubText: { fontSize: 13, color: '#aaa', textAlign: 'center' },
  contactsList: { padding: 15, gap: 10 },
  contactCard: {
    backgroundColor: 'white',
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 6,
  },
  contactInfo: { flex: 1 },
  contactDesignation: { fontSize: 16, fontWeight: 'bold', color: '#1a4c8b', marginBottom: 4 },
  contactPhone: { fontSize: 14, color: '#555' },
  callButton: {
    backgroundColor: '#1a4c8b',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  callButtonText: { color: 'white', fontWeight: 'bold', fontSize: 14 },
});