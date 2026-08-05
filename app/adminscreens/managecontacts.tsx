import { useRouter } from 'expo-router';
import { addDoc, collection, deleteDoc, doc, getDocs, orderBy, query, updateDoc } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { db } from '../../firebaseConfig';

interface HelpContact {
  id: string;
  designation: string;
  phone: string;
  order: number;
}

export default function ManageContactsScreen() {
  const router = useRouter();
  const [contacts, setContacts] = useState<HelpContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [designation, setDesignation] = useState('');
  const [phone, setPhone] = useState('');

  useEffect(() => {
    fetchContacts();
  }, []);

  async function fetchContacts() {
    try {
      const q = query(collection(db, 'helpContacts'), orderBy('order'));
      const snapshot = await getDocs(q);
      setContacts(snapshot.docs.map(d => ({ id: d.id, ...d.data() })) as HelpContact[]);
    } catch (error) {
      console.log('Error:', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleAdd() {
    if (!designation || !phone) {
      Alert.alert('Error', 'Please fill designation and phone');
      return;
    }
    setSaving(true);
    try {
      const order = contacts.length + 1;
      await addDoc(collection(db, 'helpContacts'), {
        designation,
        phone,
        order,
        createdAt: new Date().toISOString(),
      });
      setDesignation('');
      setPhone('');
      fetchContacts();
      Alert.alert('Success', 'Contact added');
    } catch {
      Alert.alert('Error', 'Failed to add contact');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string, name: string) {
    Alert.alert('Delete', `Delete ${name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          try {
            await deleteDoc(doc(db, 'helpContacts', id));
            fetchContacts();
          } catch {
            Alert.alert('Error', 'Failed to delete');
          }
        }
      }
    ]);
  }

  async function moveUp(index: number) {
    if (index === 0) return;
    try {
      const updated = [...contacts];
      const temp = updated[index - 1];
      updated[index - 1] = updated[index];
      updated[index] = temp;
      await updateDoc(doc(db, 'helpContacts', updated[index - 1].id), { order: index });
      await updateDoc(doc(db, 'helpContacts', updated[index].id), { order: index + 1 });
      fetchContacts();
    } catch {
      Alert.alert('Error', 'Failed to reorder');
    }
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.form}>

        {/* Current Contacts */}
        <Text style={styles.sectionTitle}>Current Contacts</Text>
        {loading ? (
          <ActivityIndicator color="#1a4c8b" />
        ) : contacts.length === 0 ? (
          <Text style={styles.emptyText}>No contacts added yet</Text>
        ) : (
          contacts.map((contact, index) => (
            <View key={contact.id} style={styles.contactCard}>
              <View style={{ flex: 1 }}>
                <Text style={styles.contactName}>{contact.designation}</Text>
                <Text style={styles.contactPhone}>📞 {contact.phone}</Text>
              </View>
              <View style={styles.actions}>
                {index > 0 && (
                  <TouchableOpacity style={styles.upBtn} onPress={() => moveUp(index)}>
                    <Text style={styles.upBtnText}>↑</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={styles.deleteBtn}
                  onPress={() => handleDelete(contact.id, contact.designation)}
                >
                  <Text style={styles.deleteBtnText}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}

        {/* Add New Contact */}
        <Text style={styles.sectionTitle}>Add New Contact</Text>

        <Text style={styles.label}>Designation *</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Parish Office / Vicar"
          value={designation}
          onChangeText={setDesignation}
        />

        <Text style={styles.label}>Phone Number *</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. 9876543210"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />

        <TouchableOpacity
          style={styles.saveButton}
          onPress={handleAdd}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text style={styles.saveText}>Add Contact</Text>
          )}
        </TouchableOpacity>

      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  form: { padding: 20 },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#1a4c8b', marginBottom: 12, marginTop: 10 },
  emptyText: { color: '#888', fontSize: 14, marginBottom: 15 },
  contactCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  contactName: { fontSize: 15, fontWeight: 'bold', color: '#1a4c8b' },
  contactPhone: { fontSize: 13, color: '#555', marginTop: 3 },
  actions: { gap: 6 },
  upBtn: { backgroundColor: '#eef3fb', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, alignItems: 'center' },
  upBtnText: { color: '#1a4c8b', fontWeight: 'bold', fontSize: 16 },
  deleteBtn: { backgroundColor: '#dc3545', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  deleteBtnText: { color: 'white', fontSize: 12, fontWeight: 'bold' },
  label: { fontSize: 13, fontWeight: '600', color: '#555', marginBottom: 5 },
  input: { backgroundColor: 'white', borderRadius: 10, padding: 14, fontSize: 15, marginBottom: 12, elevation: 2, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, color: '#333' },
  saveButton: { backgroundColor: '#1a4c8b', padding: 16, borderRadius: 10, alignItems: 'center', marginTop: 5, marginBottom: 30 },
  saveText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
});
