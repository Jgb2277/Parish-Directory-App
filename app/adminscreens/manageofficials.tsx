import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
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
  Image,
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
import { uploadImageToCloudinary } from '../../cloudinaryConfig';
import { AppButton } from '../../components/ui/AppButton';
import { GroupedCard } from '../../components/ui/GroupedCard';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { StateMessage } from '../../components/ui/StateMessage';
import { DEFAULT_CHURCH_ID } from '../../constants/church';
import { Theme } from '../../constants/theme';
import { auth, db } from '../../firebaseConfig';
import { sortByOrderThenName } from '../../utils/sort';

interface ChurchOfficial {
  id: string;
  name: string;
  designation: string;
  phone: string;
  photoUrl: string;
  order: number;
}

export default function ManageOfficialsScreen() {
  const insets = useSafeAreaInsets();
  const [officials, setOfficials] = useState<ChurchOfficial[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [photoMimeType, setPhotoMimeType] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [name, setName] = useState('');
  const [designation, setDesignation] = useState('');
  const [phone, setPhone] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingOrder, setEditingOrder] = useState<number | null>(null);
  const [existingPhotoUrl, setExistingPhotoUrl] = useState('');

  useEffect(() => {
    fetchOfficials();
  }, []);

  async function fetchOfficials() {
    if (!auth.currentUser) {
      setLoading(false);
      return;
    }
    setLoadError(null);
    setLoading(true);
    try {
      const q = query(
        collection(db, 'churchOfficials'),
        where('churchId', '==', DEFAULT_CHURCH_ID),
        orderBy('order')
      );
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data(),
      })) as ChurchOfficial[];
      setOfficials(sortByOrderThenName(data));
    } catch (error: any) {
      console.warn('Error fetching officials:', error?.code, error?.message, error);
      setLoadError(error?.message || 'Failed to load church officials.');
    } finally {
      setLoading(false);
    }
  }

  function startEdit(official: ChurchOfficial) {
    setName(official.name);
    setDesignation(official.designation);
    setPhone(official.phone);
    setPhotoUri(null);
    setExistingPhotoUrl(official.photoUrl || '');
    setEditingId(official.id);
    setEditingOrder(official.order);
  }

  function cancelEdit() {
    setName('');
    setDesignation('');
    setPhone('');
    setPhotoUri(null);
    setPhotoBase64(null);
    setPhotoMimeType(null);
    setExistingPhotoUrl('');
    setEditingId(null);
    setEditingOrder(null);
  }

  async function pickPhoto() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Please allow access to photos');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      setPhotoUri(result.assets[0].uri);
      setPhotoBase64(result.assets[0].base64 || null);
      setPhotoMimeType(result.assets[0].mimeType || null);
    }
  }

  async function handleAdd() {
    if (!name || !designation || !phone) {
      Alert.alert('Error', 'Please fill name, designation and phone');
      return;
    }

    setSaving(true);
    try {
      let finalPhotoUrl = existingPhotoUrl;

      if (photoUri) {
        setUploadingPhoto(true);
        try {
          finalPhotoUrl = await uploadImageToCloudinary(photoUri, {
            base64: photoBase64,
            mimeType: photoMimeType,
          });
        } catch (uploadErr: any) {
          console.warn('Official photo upload failed:', uploadErr?.message || uploadErr);
          Alert.alert(
            'Photo Upload Failed',
            `${uploadErr?.message || 'Failed to upload photo'}\n\nSaving official without new photo.`
          );
        } finally {
          setUploadingPhoto(false);
        }
      }

      if (editingId) {
        await updateDoc(doc(db, 'churchOfficials', editingId), {
          name,
          designation,
          phone,
          photoUrl: finalPhotoUrl,
          order: editingOrder || 1,
          churchId: DEFAULT_CHURCH_ID,
          updatedAt: new Date().toISOString(),
        });
        cancelEdit();
        Alert.alert('Success', 'Official updated successfully');
      } else {
        const order = officials.length + 1;
        await addDoc(collection(db, 'churchOfficials'), {
          name,
          designation,
          phone,
          photoUrl: finalPhotoUrl,
          order,
          churchId: DEFAULT_CHURCH_ID,
          createdAt: new Date().toISOString(),
        });
        setName('');
        setDesignation('');
        setPhone('');
        setPhotoUri(null);
        setPhotoBase64(null);
        setPhotoMimeType(null);
        Alert.alert('Success', 'Official added successfully');
      }

      fetchOfficials();
    } catch {
      Alert.alert(
        'Error',
        editingId ? 'Failed to update official' : 'Failed to add official'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string, officialName: string) {
    Alert.alert('Delete', `Delete ${officialName}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteDoc(doc(db, 'churchOfficials', id));
            fetchOfficials();
          } catch {
            Alert.alert('Error', 'Failed to delete');
          }
        },
      },
    ]);
  }

  async function moveUp(index: number) {
    if (index === 0) return;
    const updated = [...officials];
    const temp = updated[index - 1];
    updated[index - 1] = updated[index];
    updated[index] = temp;

    try {
      await updateDoc(doc(db, 'churchOfficials', updated[index - 1].id), { order: index });
      await updateDoc(doc(db, 'churchOfficials', updated[index].id), { order: index + 1 });
      fetchOfficials();
    } catch {
      Alert.alert('Error', 'Failed to reorder');
    }
  }

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader
        title="Manage Officials"
        subtitle="Priests & parish executives"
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
          {/* Current Officials */}
          <SectionHeader title="Current Officials" count={officials.length} />
          {loading ? (
            <View style={styles.loaderBox}>
              <ActivityIndicator color={Theme.colors.accent} />
            </View>
          ) : loadError ? (
            <StateMessage
              icon="alert-circle-outline"
              tone="error"
              title="Couldn't load church officials"
              message={loadError}
              actionLabel="Retry"
              onAction={fetchOfficials}
            />
          ) : officials.length === 0 ? (
            <StateMessage
              icon="people-outline"
              tone="neutral"
              title="No officials added yet"
              message="Add clergy and parish office bearers below."
            />
          ) : (
            <GroupedCard style={styles.listCard}>
              {officials.map((official, index) => {
                const isLast = index === officials.length - 1;
                const initial = official.name.trim().charAt(0).toUpperCase() || 'O';

                return (
                  <View
                    key={official.id}
                    style={[styles.officialRow, !isLast && styles.rowDivider]}
                  >
                    <View style={styles.officialTopRow}>
                      {official.photoUrl ? (
                        <Image
                          source={{ uri: official.photoUrl }}
                          style={styles.officialPhoto}
                        />
                      ) : (
                        <View style={styles.avatarPlaceholder}>
                          <Text style={styles.avatarText}>{initial}</Text>
                        </View>
                      )}

                      <View style={styles.officialInfo}>
                        <Text style={styles.officialName}>{official.name}</Text>
                        <Text style={styles.officialDesignation}>
                          {official.designation}
                        </Text>
                        <Text style={styles.officialPhone}>{official.phone}</Text>
                      </View>

                      {index > 0 && (
                        <Pressable
                          onPress={() => moveUp(index)}
                          style={({ pressed }) => [
                            styles.moveUpBtn,
                            pressed && styles.pressedOpacity,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`Move ${official.name} up`}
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
                        onPress={() => startEdit(official)}
                        style={styles.actionBtnFlex}
                      />
                      <AppButton
                        label="Delete"
                        variant="danger"
                        size="sm"
                        onPress={() => handleDelete(official.id, official.name)}
                        style={styles.actionBtnFlex}
                      />
                    </View>
                  </View>
                );
              })}
            </GroupedCard>
          )}

          {/* Add / Edit Official Form */}
          <SectionHeader
            title={editingId ? 'Edit Official' : 'Add New Official'}
            rightLabel={editingId ? 'Cancel Edit' : undefined}
            onRightPress={editingId ? cancelEdit : undefined}
            style={styles.sectionGap}
          />
          <GroupedCard style={styles.card}>
            <View style={styles.photoPickerWrap}>
              <Pressable
                onPress={pickPhoto}
                style={({ pressed }) => [
                  styles.photoPicker,
                  pressed && styles.pressedOpacity,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Select official photo"
              >
                {photoUri ? (
                  <Image source={{ uri: photoUri }} style={styles.photoPreview} />
                ) : existingPhotoUrl ? (
                  <Image
                    source={{ uri: existingPhotoUrl }}
                    style={styles.photoPreview}
                  />
                ) : (
                  <View style={styles.photoPlaceholder}>
                    <Ionicons
                      name="camera-outline"
                      size={26}
                      color={Theme.colors.accent}
                    />
                    <Text style={styles.photoLabel}>Add Photo</Text>
                  </View>
                )}
              </Pressable>
            </View>

            <Text style={styles.label}>Full Name *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Fr. Thomas Abraham"
              placeholderTextColor={Theme.colors.textMuted}
              value={name}
              onChangeText={setName}
            />

            <Text style={styles.label}>Designation *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Vicar"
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
                label={editingId ? 'Update Official' : 'Add Official'}
                icon={editingId ? 'checkmark-outline' : 'person-add-outline'}
                onPress={handleAdd}
                loading={saving || uploadingPhoto}
                disabled={saving || uploadingPhoto}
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
  officialRow: {
    padding: Theme.spacing.lg,
    gap: Theme.spacing.md,
  },
  rowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.colors.border,
  },
  officialTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Theme.spacing.md,
  },
  officialPhoto: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: Theme.colors.borderStrong,
  },
  avatarPlaceholder: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: Theme.colors.accent,
    fontSize: 19,
    fontWeight: '600',
  },
  officialInfo: {
    flex: 1,
  },
  officialName: {
    color: Theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  officialDesignation: {
    color: Theme.colors.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  officialPhone: {
    color: Theme.colors.accent,
    fontSize: 13,
    marginTop: 3,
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
  photoPickerWrap: {
    alignItems: 'center',
    marginBottom: Theme.spacing.lg,
  },
  photoPicker: {
    width: 96,
    height: 96,
    borderRadius: 48,
    overflow: 'hidden',
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoPreview: {
    width: 96,
    height: 96,
  },
  photoPlaceholder: {
    alignItems: 'center',
    gap: 4,
  },
  photoLabel: {
    color: Theme.colors.textSecondary,
    fontSize: 11,
    fontWeight: '500',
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
