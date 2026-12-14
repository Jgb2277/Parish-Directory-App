import * as ImagePicker from 'expo-image-picker';
import { addDoc, collection, deleteDoc, doc, getDocs, orderBy, query, updateDoc, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { uploadImageToCloudinary } from '../../cloudinaryConfig';
import { DEFAULT_CHURCH_ID } from '../../constants/church';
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

  // Form fields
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
        ...d.data()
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

      // Upload photo if selected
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
        // Update existing official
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
        // Create new official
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
    } catch (error) {
      Alert.alert('Error', editingId ? 'Failed to update official' : 'Failed to add official');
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
        }
      }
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
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 24 }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.form}>

        {/* Current Officials */}
        <Text style={styles.sectionTitle}>Current Officials</Text>
        {loading ? (
          <ActivityIndicator color="#1a4c8b" />
        ) : loadError ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>⚠️ {loadError}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={fetchOfficials}>
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : officials.length === 0 ? (
          <Text style={styles.emptyText}>No officials added yet</Text>
        ) : (
          officials.map((official, index) => (
            <View key={official.id} style={styles.officialCard}>
              {/* Photo */}
              {official.photoUrl ? (
                <Image source={{ uri: official.photoUrl }} style={styles.officialPhoto} />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Text style={styles.avatarText}>
                    {official.name.charAt(0).toUpperCase()}
                  </Text>
                </View>
              )}

              {/* Details */}
              <View style={{ flex: 1 }}>
                <Text style={styles.officialName}>{official.name}</Text>
                <Text style={styles.officialDesignation}>{official.designation}</Text>
                <Text style={styles.officialPhone}>📞 {official.phone}</Text>
              </View>

              {/* Actions */}
              <View style={styles.actions}>
                {index > 0 && (
                  <TouchableOpacity style={styles.upBtn} onPress={() => moveUp(index)}>
                    <Text style={styles.upBtnText}>↑</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={styles.editBtn}
                  onPress={() => startEdit(official)}
                  activeOpacity={0.75}
                >
                  <Text style={styles.editBtnText}>Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.deleteBtn}
                  onPress={() => handleDelete(official.id, official.name)}
                  activeOpacity={0.75}
                >
                  <Text style={styles.deleteBtnText}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}

        {/* Add / Edit Official Form */}
        <View style={styles.formHeaderRow}>
          <Text style={styles.sectionTitle}>
            {editingId ? 'Edit Official' : 'Add New Official'}
          </Text>
          {editingId && (
            <TouchableOpacity onPress={cancelEdit} style={styles.cancelLinkBtn}>
              <Text style={styles.cancelLinkText}>✕ Cancel</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Photo Picker */}
        <TouchableOpacity style={styles.photoPicker} onPress={pickPhoto}>
          {photoUri ? (
            <Image source={{ uri: photoUri }} style={styles.photoPreview} />
          ) : existingPhotoUrl ? (
            <Image source={{ uri: existingPhotoUrl }} style={styles.photoPreview} />
          ) : (
            <View style={styles.photoPlaceholder}>
              <Text style={styles.photoEmoji}>📷</Text>
              <Text style={styles.photoLabel}>Tap to add photo</Text>
            </View>
          )}
        </TouchableOpacity>

        <Text style={styles.label}>Full Name *</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Fr. Thomas Abraham"
          placeholderTextColor="#627694"
          value={name}
          onChangeText={setName}
        />

        <Text style={styles.label}>Designation *</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Vicar"
          placeholderTextColor="#627694"
          value={designation}
          onChangeText={setDesignation}
        />

        <Text style={styles.label}>Phone *</Text>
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
            disabled={saving || uploadingPhoto}
            activeOpacity={0.8}
          >
            {saving || uploadingPhoto ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text style={styles.saveText}>
                {editingId ? 'Update Official' : 'Add Official'}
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
  officialCard: { backgroundColor: '#101a2e', borderRadius: 14, padding: 14, marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: '#1c2d4c' },
  officialPhoto: { width: 55, height: 55, borderRadius: 28 },
  avatarPlaceholder: { width: 55, height: 55, borderRadius: 28, backgroundColor: '#1e3352', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#2b6cb0' },
  avatarText: { color: '#93c5fd', fontSize: 22, fontWeight: 'bold' },
  officialName: { fontSize: 15, fontWeight: 'bold', color: '#f0f4fc' },
  officialDesignation: { fontSize: 13, color: '#94a7c6', marginTop: 2 },
  officialPhone: { fontSize: 13, color: '#93c5fd', marginTop: 2 },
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
  photoPicker: { alignSelf: 'center', marginBottom: 15 },
  photoPreview: { width: 100, height: 100, borderRadius: 50, borderWidth: 3, borderColor: '#2b6cb0' },
  photoPlaceholder: { width: 100, height: 100, borderRadius: 50, backgroundColor: '#101a2e', justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#2b6cb0', borderStyle: 'dashed' },
  photoEmoji: { fontSize: 30 },
  photoLabel: { fontSize: 11, color: '#94a7c6', marginTop: 4 },
  label: { fontSize: 13, fontWeight: '600', color: '#94a7c6', marginBottom: 6 },
  input: { backgroundColor: '#101a2e', borderRadius: 12, padding: 14, fontSize: 15, marginBottom: 14, borderWidth: 1, borderColor: '#1c2d4c', color: '#f0f4fc' },
  saveButton: { backgroundColor: '#2b6cb0', padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 8, marginBottom: 30, shadowColor: '#2b6cb0', shadowOpacity: 0.35, shadowRadius: 8, elevation: 4 },
  saveText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
  errorBox: { backgroundColor: 'rgba(239, 68, 68, 0.15)', borderWidth: 1, borderColor: '#ef4444', borderRadius: 12, padding: 14, marginBottom: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  errorText: { color: '#fca5a5', fontSize: 13, flex: 1 },
  retryBtn: { backgroundColor: '#ef4444', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  retryBtnText: { color: 'white', fontSize: 12, fontWeight: '700' },
});