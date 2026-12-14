import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '../../components/ui/AppButton';
import { GroupedCard } from '../../components/ui/GroupedCard';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { StateMessage } from '../../components/ui/StateMessage';
import { DEFAULT_CHURCH_ID } from '../../constants/church';
import { Theme } from '../../constants/theme';
import { auth, db } from '../../firebaseConfig';
import { sortByOrderThenName } from '../../utils/sort';

interface HelpContact {
  id: string;
  designation: string;
  phone: string;
  order: number;
}

export default function ManageContactsScreen() {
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
      Alert.alert(
        'Error',
        editingId ? 'Failed to update contact' : 'Failed to add contact'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string, name: string) {
    Alert.alert('Delete', `Delete ${name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteDoc(doc(db, 'helpContacts', id));
            fetchContacts();
          } catch {
            Alert.alert('Error', 'Failed to delete');
          }
        },
      },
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
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader
        title="Manage Help Contacts"
        subtitle="Parish office & emergency numbers"
        showBack
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, 20) + 28 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Current Contacts */}
          <SectionHeader title="Current Contacts" count={contacts.length} />
          {loading ? (
            <View style={styles.loaderBox}>
              <ActivityIndicator color={Theme.colors.accent} />
            </View>
          ) : loadError ? (
            <StateMessage
              icon="alert-circle-outline"
              tone="error"
              title="Couldn't load help contacts"
              message={loadError}
              actionLabel="Retry"
              onAction={fetchContacts}
            />
          ) : contacts.length === 0 ? (
            <StateMessage
              icon="call-outline"
              tone="neutral"
              title="No contacts added yet"
              message="Add parish office and helpline numbers below."
            />
          ) : (
            <GroupedCard style={styles.listCard}>
              {contacts.map((contact, index) => {
                const isLast = index === contacts.length - 1;
                return (
                  <View
                    key={contact.id}
                    style={[styles.contactRow, !isLast && styles.rowDivider]}
                  >
                    <View style={styles.contactTopRow}>
                      <View style={styles.iconWell}>
                        <Ionicons
                          name="call-outline"
                          size={18}
                          color={Theme.colors.success}
                        />
                      </View>
                      <View style={styles.contactInfo}>
                        <Text style={styles.contactName}>{contact.designation}</Text>
                        <Text style={styles.contactPhone}>{contact.phone}</Text>
                      </View>
                      {index > 0 && (
                        <Pressable
                          onPress={() => moveUp(index)}
                          style={({ pressed }) => [
                            styles.moveUpBtn,
                            pressed && styles.pressedOpacity,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`Move ${contact.designation} up`}
                        >
                          <Ionicons
                            name="arrow-up-outline"
                            size={18}
                            color={Theme.colors.accent}
                          />
                        </Pressable>
                      )}
                    </View>

                    <View style={styles.actionRow}>
                      <AppButton
                        label="Edit"
                        variant="secondary"
                        size="sm"
                        onPress={() => startEdit(contact)}
                        style={styles.actionBtnFlex}
                      />
                      <AppButton
                        label="Delete"
                        variant="danger"
                        size="sm"
                        onPress={() => handleDelete(contact.id, contact.designation)}
                        style={styles.actionBtnFlex}
                      />
                    </View>
                  </View>
                );
              })}
            </GroupedCard>
          )}

          {/* Add / Edit Contact Form */}
          <SectionHeader
            title={editingId ? 'Edit Contact' : 'Add New Contact'}
            rightLabel={editingId ? 'Cancel Edit' : undefined}
            onRightPress={editingId ? cancelEdit : undefined}
            style={styles.sectionGap}
          />
          <GroupedCard style={styles.card}>
            <Text style={styles.label}>Designation *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Parish Office / Vicar"
              placeholderTextColor={Theme.colors.textMuted}
              value={designation}
              onChangeText={setDesignation}
            />

            <Text style={styles.label}>Phone Number *</Text>
            <TextInput
              style={[styles.input, styles.tabularInput]}
              placeholder="e.g. 9876543210"
              placeholderTextColor={Theme.colors.textMuted}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
            />

            <View style={styles.formButtons}>
              {editingId && (
                <AppButton
                  label="Cancel"
                  variant="secondary"
                  onPress={cancelEdit}
                  style={styles.formBtnFlex}
                />
              )}
              <AppButton
                label={editingId ? 'Update Contact' : 'Add Contact'}
                icon={editingId ? 'checkmark-outline' : 'add-outline'}
                onPress={handleAdd}
                loading={saving}
                disabled={saving}
                style={editingId ? styles.formBtnFlex : undefined}
                fullWidth={!editingId}
              />
            </View>
          </GroupedCard>
        </ScrollView>
      </KeyboardAvoidingView>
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
  content: {
    paddingHorizontal: Theme.spacing.lg,
    paddingTop: Theme.spacing.md,
  },
  sectionGap: {
    marginTop: Theme.spacing.xl,
  },
  loaderBox: {
    paddingVertical: Theme.spacing.xl,
    alignItems: 'center',
  },
  listCard: {
    marginBottom: Theme.spacing.sm,
  },
  contactRow: {
    padding: Theme.spacing.lg,
    gap: Theme.spacing.md,
  },
  rowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.colors.border,
  },
  contactTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Theme.spacing.md,
  },
  iconWell: {
    width: 40,
    height: 40,
    borderRadius: Theme.radius.md,
    backgroundColor: Theme.colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactInfo: {
    flex: 1,
  },
  contactName: {
    color: Theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  contactPhone: {
    color: Theme.colors.textSecondary,
    fontSize: 14,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  moveUpBtn: {
    width: 44,
    height: 44,
    borderRadius: Theme.radius.md,
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    gap: Theme.spacing.md,
  },
  actionBtnFlex: {
    flex: 1,
  },
  card: {
    padding: Theme.spacing.lg,
  },
  label: {
    color: Theme.colors.textSecondary,
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 6,
  },
  input: {
    minHeight: 48,
    backgroundColor: Theme.colors.surfaceElevated,
    borderRadius: Theme.radius.md,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    paddingHorizontal: Theme.spacing.md,
    color: Theme.colors.textPrimary,
    fontSize: 15,
    marginBottom: Theme.spacing.md,
  },
  tabularInput: {
    fontVariant: ['tabular-nums'],
  },
  formButtons: {
    flexDirection: 'row',
    gap: Theme.spacing.md,
    marginTop: Theme.spacing.xs,
  },
  formBtnFlex: {
    flex: 1,
  },
  pressedOpacity: {
    opacity: 0.72,
  },
});
