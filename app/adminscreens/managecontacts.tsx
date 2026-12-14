import { useRouter } from 'expo-router';
import { addDoc, collection, deleteDoc, doc, getDocs, orderBy, query, updateDoc, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { auth, db } from '../../firebaseConfig';
import { DEFAULT_CHURCH_ID } from '../../constants/church';
import { sortByOrderThenName } from '../../utils/sort';

interface HelpContact {
  id: string;
  designation: string;
  phone: string;
  order: number;
}

export default function ManageContactsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [contacts, setContacts] = useState<HelpContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [designation, setDesignation] = useState('');
  const [phone, setPhone] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingOrder, setEditingOrder] = useState<number | null>(null);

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
      setContacts(
        sortByOrderThenName(
          snapshot.docs.map(d => ({ id: d.id, ...d.data() })) as HelpContact[]
        )
      );
    } catch (error: any) {
      console.warn('Error fetching contacts:', error?.code, error?.message, error);
      setLoadError(error?.message || 'Failed to load help contacts.');
    } finally {
      setLoading(false);
    }
  }

  function startEdit(contact: HelpContact) {
    setDesignation(contact.designation);
    setPhone(contact.phone);
    setEditingId(contact.id);
    setEditingOrder(contact.order);
  }

  function cancelEdit() {
    setDesignation('');
    setPhone('');
    setEditingId(null);
    setEditingOrder(null);
  }

  async function handleAdd() {
    if (!designation || !phone) {
      Alert.alert('Error', 'Please fill designation and phone');
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        // Update contact
        await updateDoc(doc(db, 'helpContacts', editingId), {
          designation,
          phone,
          order: editingOrder || 1,
          churchId: DEFAULT_CHURCH_ID,
          updatedAt: new Date().toISOString(),
        });
        cancelEdit();
        Alert.alert('Success', 'Contact updated successfully');
      } else {
        // Create new contact
        const order = contacts.length + 1;
        await addDoc(collection(db, 'helpContacts'), {
          designation,
          phone,
          order,
          churchId: DEFAULT_CHURCH_ID,
          createdAt: new Date().toISOString(),
        });
        setDesignation('');
        setPhone('');
        Alert.alert('Success', 'Contact added');
      }

      fetchContacts();
    } catch {
      Alert.alert('Error', editingId ? 'Failed to update contact' : 'Failed to add contact');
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
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 24 }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.form}>

        {/* Current Contacts */}
        <Text style={styles.sectionTitle}>Current Contacts</Text>
        {loading ? (
          <ActivityIndicator color="#1a4c8b" />
        ) : loadError ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>⚠️ {loadError}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={fetchContacts}>
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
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
                  style={styles.editBtn}
                  onPress={() => startEdit(contact)}
                  activeOpacity={0.75}
                >
                  <Text style={styles.editBtnText}>Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.deleteBtn}
                  onPress={() => handleDelete(contact.id, contact.designation)}
                  activeOpacity={0.75}
                >
                  <Text style={styles.deleteBtnText}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}

        {/* Add / Edit Contact */}
        <View style={styles.formHeaderRow}>
          <Text style={styles.sectionTitle}>
            {editingId ? 'Edit Contact' : 'Add New Contact'}
          </Text>
          {editingId && (
            <TouchableOpacity onPress={cancelEdit} style={styles.cancelLinkBtn}>
              <Text style={styles.cancelLinkText}>✕ Cancel</Text>
            </TouchableOpacity>
          )}
        </View>

        <Text style={styles.label}>Designation *</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Parish Office / Vicar"
          placeholderTextColor="#627694"
          value={designation}
          onChangeText={setDesignation}
        />

        <Text style={styles.label}>Phone Number *</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. 9876543210"
          placeholderTextColor="#627694"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />

        <View style={styles.formButtonRow}>
          <TouchableOpacity
            style={[styles.saveButton, editingId && { flex: 1 }]}
            onPress={handleAdd}
            disabled={saving}
            activeOpacity={0.8}
          >
            {saving ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text style={styles.saveText}>
                {editingId ? 'Update Contact' : 'Add Contact'}
              </Text>
            )}
          </TouchableOpacity>

          {editingId && (
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={cancelEdit}
              activeOpacity={0.8}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
          )}
        </View>

      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#090e1a' },
  form: { padding: 20 },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#f0f4fc', marginBottom: 12, marginTop: 10 },
  emptyText: { color: '#627694', fontSize: 14, marginBottom: 15 },
  contactCard: {
    backgroundColor: '#101a2e',
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1c2d4c',
  },
  contactName: { fontSize: 15, fontWeight: 'bold', color: '#f0f4fc' },
  contactPhone: { fontSize: 13, color: '#94a7c6', marginTop: 3 },
  actions: { gap: 6 },
  upBtn: { backgroundColor: '#1e3352', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6, alignItems: 'center' },
  upBtnText: { color: '#93c5fd', fontWeight: 'bold', fontSize: 16 },
  editBtn: { backgroundColor: 'rgba(59, 130, 246, 0.2)', borderWidth: 1, borderColor: '#3b82f6', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, alignItems: 'center' },
  editBtnText: { color: '#60a5fa', fontSize: 12, fontWeight: 'bold' },
  deleteBtn: { backgroundColor: 'rgba(239, 68, 68, 0.2)', borderWidth: 1, borderColor: '#ef4444', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, alignItems: 'center' },
  deleteBtnText: { color: '#ef4444', fontSize: 12, fontWeight: 'bold' },
  formHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, marginTop: 10 },
  cancelLinkBtn: { paddingVertical: 4, paddingHorizontal: 8 },
  cancelLinkText: { color: '#94a7c6', fontSize: 13, fontWeight: '600' },
  formButtonRow: { flexDirection: 'row', gap: 10, marginTop: 8, marginBottom: 30 },
  cancelButton: { backgroundColor: '#1e293b', padding: 16, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#334155', minWidth: 100 },
  cancelButtonText: { color: '#94a7c6', fontSize: 16, fontWeight: 'bold' },
  label: { fontSize: 13, fontWeight: '600', color: '#94a7c6', marginBottom: 6 },
  input: {
    backgroundColor: '#101a2e',
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#1c2d4c',
    color: '#f0f4fc',
  },
  saveButton: {
    backgroundColor: '#2b6cb0',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 30,
    shadowColor: '#2b6cb0',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  saveText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
  errorBox: { backgroundColor: 'rgba(239, 68, 68, 0.15)', borderWidth: 1, borderColor: '#ef4444', borderRadius: 12, padding: 14, marginBottom: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  errorText: { color: '#fca5a5', fontSize: 13, flex: 1 },
  retryBtn: { backgroundColor: '#ef4444', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  retryBtnText: { color: 'white', fontSize: 12, fontWeight: '700' },
});
