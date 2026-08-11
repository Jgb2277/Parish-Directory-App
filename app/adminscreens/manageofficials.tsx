import { StyleSheet, Text, View, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Alert, Image } from 'react-native';
import { useState, useEffect } from 'react';
import { collection, getDocs, addDoc, deleteDoc, doc, updateDoc, orderBy, query } from 'firebase/firestore';
import { db } from '../../firebaseConfig';
import * as ImagePicker from 'expo-image-picker';
import { uploadImageToCloudinary } from '../../cloudinaryConfig';

interface ChurchOfficial {
  id: string;
  name: string;
  designation: string;
  phone: string;
  photoUrl: string;
  order: number;
}

export default function ManageOfficialsScreen() {
  const [officials, setOfficials] = useState<ChurchOfficial[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Form fields
  const [name, setName] = useState('');
  const [designation, setDesignation] = useState('');
  const [phone, setPhone] = useState('');

  useEffect(() => {
    fetchOfficials();
  }, []);

  async function fetchOfficials() {
    try {
      const q = query(collection(db, 'churchOfficials'), orderBy('order'));
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data()
      })) as ChurchOfficial[];
      setOfficials(data);
    } catch (error) {
      console.log('Error fetching officials:', error);
    } finally {
      setLoading(false);
    }
  }

  async function pickPhoto() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Please allow access to photos');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled) {
      setPhotoUri(result.assets[0].uri);
    }
  }

  async function handleAdd() {
    if (!name || !designation || !phone) {
      Alert.alert('Error', 'Please fill name, designation and phone');
      return;
    }

    setSaving(true);
    try {
      let finalPhotoUrl = '';

      // Upload photo if selected
      if (photoUri) {
        setUploadingPhoto(true);
        try {
          finalPhotoUrl = await uploadImageToCloudinary(photoUri);
        } catch {
          Alert.alert('Warning', 'Photo upload failed. Official will be saved without photo.');
        } finally {
          setUploadingPhoto(false);
        }
      }

      const order = officials.length + 1;

      await addDoc(collection(db, 'churchOfficials'), {
        name,
        designation,
        phone,
        photoUrl: finalPhotoUrl,
        order,
        createdAt: new Date().toISOString(),
      });

      // Reset form
      setName('');
      setDesignation('');
      setPhone('');
      setPhotoUri(null);

      fetchOfficials();
      Alert.alert('Success', 'Official added successfully');
    } catch (error) {
      Alert.alert('Error', 'Failed to add official');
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
    <ScrollView style={styles.container}>
      <View style={styles.form}>

        {/* Current Officials */}
        <Text style={styles.sectionTitle}>Current Officials</Text>
        {loading ? (
          <ActivityIndicator color="#1a4c8b" />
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
                  style={styles.deleteBtn}
                  onPress={() => handleDelete(official.id, official.name)}
                >
                  <Text style={styles.deleteBtnText}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}

        {/* Add New Official */}
        <Text style={styles.sectionTitle}>Add New Official</Text>

        {/* Photo Picker */}
        <TouchableOpacity style={styles.photoPicker} onPress={pickPhoto}>
          {photoUri ? (
            <Image source={{ uri: photoUri }} style={styles.photoPreview} />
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
          value={name}
          onChangeText={setName}
        />

        <Text style={styles.label}>Designation *</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Vicar"
          value={designation}
          onChangeText={setDesignation}
        />

        <Text style={styles.label}>Phone *</Text>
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
          disabled={saving || uploadingPhoto}
        >
          {saving || uploadingPhoto ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text style={styles.saveText}>Add Official</Text>
          )}
        </TouchableOpacity>

      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#eef6ff' },
  form: { padding: 20 },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#1a4c8b', marginBottom: 12, marginTop: 10 },
  emptyText: { color: '#888', fontSize: 14, marginBottom: 15 },
  officialCard: { backgroundColor: 'white', borderRadius: 12, padding: 12, marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 12, elevation: 2, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4 },
  officialPhoto: { width: 55, height: 55, borderRadius: 28 },
  avatarPlaceholder: { width: 55, height: 55, borderRadius: 28, backgroundColor: '#1a4c8b', justifyContent: 'center', alignItems: 'center' },
  avatarText: { color: 'white', fontSize: 22, fontWeight: 'bold' },
  officialName: { fontSize: 14, fontWeight: 'bold', color: '#1a4c8b' },
  officialDesignation: { fontSize: 12, color: '#555', marginTop: 2 },
  officialPhone: { fontSize: 12, color: '#888', marginTop: 2 },
  actions: { gap: 6 },
  upBtn: { backgroundColor: '#eef3fb', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, alignItems: 'center' },
  upBtnText: { color: '#1a4c8b', fontWeight: 'bold', fontSize: 16 },
  deleteBtn: { backgroundColor: '#dc3545', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  deleteBtnText: { color: 'white', fontSize: 12, fontWeight: 'bold' },
  photoPicker: { alignSelf: 'center', marginBottom: 15 },
  photoPreview: { width: 100, height: 100, borderRadius: 50, borderWidth: 3, borderColor: '#1a4c8b' },
  photoPlaceholder: { width: 100, height: 100, borderRadius: 50, backgroundColor: 'white', justifyContent: 'center', alignItems: 'center', borderWidth: 3, borderColor: '#1a4c8b', borderStyle: 'dashed' },
  photoEmoji: { fontSize: 30 },
  photoLabel: { fontSize: 11, color: '#888', marginTop: 4 },
  label: { fontSize: 13, fontWeight: '600', color: '#555', marginBottom: 5 },
  input: { backgroundColor: 'white', borderRadius: 10, padding: 14, fontSize: 15, marginBottom: 12, elevation: 2, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, color: '#333' },
  saveButton: { backgroundColor: '#1a4c8b', padding: 16, borderRadius: 10, alignItems: 'center', marginTop: 5, marginBottom: 30 },
  saveText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
});