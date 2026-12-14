import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { addDoc, collection, doc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { uploadImageToCloudinary } from '../../cloudinaryConfig';
import { DEFAULT_CHURCH_ID } from '../../constants/church';
import { db } from '../../firebaseConfig';
import { sortUnits, sortWards } from '../../utils/sort';

export default function AddFamilyScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(false);
  const [wards, setWards] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);
  const [selectedWardId, setSelectedWardId] = useState('');
  const [selectedWardName, setSelectedWardName] = useState('');
  const [selectedUnitId, setSelectedUnitId] = useState('');
  const [selectedUnitName, setSelectedUnitName] = useState('');
  const [familyName, setFamilyName] = useState('');
  const [houseName, setHouseName] = useState('');
  const [phone1, setPhone1] = useState('');
  const [phone2, setPhone2] = useState('');
  const [email, setEmail] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [photoMimeType, setPhotoMimeType] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => { fetchWards(); }, []);

  useEffect(() => {
    if (selectedWardId) {
      fetchUnits(selectedWardId);
      setSelectedUnitId('');
      setSelectedUnitName('');
    }
  }, [selectedWardId]);

  async function fetchWards() {
    setLoadError(null);
    try {
      const snapshot = await getDocs(collection(db, 'wards'));
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setWards(sortWards(data));
    } catch (error: any) {
      console.error('Error loading wards:', error?.code, error?.message, error);
      setLoadError(error?.message || 'Failed to load wards.');
    }
  }

  async function fetchUnits(wardId: string) {
    setLoadError(null);
    try {
      const q = query(collection(db, 'units'), where('wardId', '==', wardId));
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setUnits(sortUnits(data));
    } catch (error: any) {
      console.error('Error loading units:', error?.code, error?.message, error);
      setLoadError(error?.message || 'Failed to load units for selected ward.');
    }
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

  async function handleAddFamily() {
    if (!familyName || !houseName || !phone1 || !selectedWardId || !selectedUnitId) {
      Alert.alert('Error', 'Please fill all required fields and select ward and unit');
      return;
    }

    setLoading(true);
    try {
      let finalPhotoUrl = '';
      if (photoUri) {
        setUploadingPhoto(true);
        try {
          finalPhotoUrl = await uploadImageToCloudinary(photoUri, {
            base64: photoBase64,
            mimeType: photoMimeType,
          });
        } catch (error: any) {
          console.warn('Family photo upload failed:', error?.message || error);
          Alert.alert(
            'Photo Upload Failed',
            `${error?.message || 'Photo upload failed'}\n\nFamily will be saved without photo.`
          );
        } finally {
          setUploadingPhoto(false);
        }
      }

      const familyRef = await addDoc(collection(db, 'families'), {
        familyName,
        houseName,
        phone1,
        phone2,
        email,

        // Location relationships
        wardId: selectedWardId,
        wardName: selectedWardName,
        unitId: selectedUnitId,
        unitName: selectedUnitName,

        // Family information
        photoUrl: finalPhotoUrl,
        memberCount: 0,

        // Family lifecycle
        status: 'active',
        churchId: DEFAULT_CHURCH_ID,

        createdAt: new Date().toISOString(),
      });

      try {
        await setDoc(doc(db, 'familyDirectoryIndex', familyRef.id), {
          familyName,
          houseName,
          wardId: selectedWardId,
          wardName: selectedWardName,
          unitId: selectedUnitId,
          unitName: selectedUnitName,
          churchId: DEFAULT_CHURCH_ID,
        });
      } catch (idxErr) {
        console.warn('familyDirectoryIndex sync skipped:', idxErr);
      }

      console.log('✅ FAMILY CREATED');
      console.log('Family ID:', familyRef.id);
      console.log('Family Name:', familyName);
      console.log('Ward ID:', selectedWardId);
      console.log('Unit ID:', selectedUnitId);

      Alert.alert('Success', 'Family added successfully', [
        { text: 'OK', onPress: () => router.back() }
      ]);
    } catch (error) {
      Alert.alert('Error', 'Failed to add family');
      console.log(error);
    } finally {
      setLoading(false);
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

        {/* Photo Section */}
        <Text style={styles.sectionTitle}>Family Photo</Text>
        <TouchableOpacity style={styles.photoPicker} onPress={pickPhoto}>
          {photoUri ? (
            <Image source={{ uri: photoUri }} style={styles.photoPreview} />
          ) : (
            <View style={styles.photoPlaceholder}>
              <Text style={styles.photoPlaceholderText}>📷</Text>
              <Text style={styles.photoPlaceholderLabel}>Tap to add photo</Text>
            </View>
          )}
        </TouchableOpacity>

        <Text style={styles.sectionTitle}>Family Information</Text>

        <Text style={styles.label}>Family Name *</Text>
        <TextInput style={styles.input} placeholder="e.g. Mathew Family" value={familyName} onChangeText={setFamilyName} />

        <Text style={styles.label}>House Name *</Text>
        <TextInput style={styles.input} placeholder="e.g. Pulickal House" value={houseName} onChangeText={setHouseName} />

        <Text style={styles.label}>Phone 1 *</Text>
        <TextInput style={styles.input} placeholder="+91 98765 43210" value={phone1} onChangeText={setPhone1} keyboardType="phone-pad" />

        <Text style={styles.label}>Phone 2</Text>
        <TextInput style={styles.input} placeholder="Optional" value={phone2} onChangeText={setPhone2} keyboardType="phone-pad" />

        <Text style={styles.label}>Email</Text>
        <TextInput style={styles.input} placeholder="Optional" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />

        <Text style={styles.sectionTitle}>Select Ward *</Text>
        {loadError && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>⚠️ {loadError}</Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => {
                fetchWards();
                if (selectedWardId) fetchUnits(selectedWardId);
              }}
            >
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}
        {wards.map((ward) => (
          <TouchableOpacity
            key={ward.id}
            style={[styles.option, selectedWardId === ward.id && styles.optionSelected]}
            onPress={() => { setSelectedWardId(ward.id); setSelectedWardName(ward.name); }}
          >
            <Text style={[styles.optionText, selectedWardId === ward.id && styles.optionTextSelected]}>
              {ward.name}
            </Text>
          </TouchableOpacity>
        ))}

        {selectedWardId ? (
          <>
            <Text style={styles.sectionTitle}>Select Unit *</Text>
            {units.length === 0 ? (
              <Text style={styles.noUnits}>No units found for this ward</Text>
            ) : (
              units.map((unit) => (
                <TouchableOpacity
                  key={unit.id}
                  style={[styles.option, selectedUnitId === unit.id && styles.optionSelected]}
                  onPress={() => { setSelectedUnitId(unit.id); setSelectedUnitName(unit.name); }}
                >
                  <Text style={[styles.optionText, selectedUnitId === unit.id && styles.optionTextSelected]}>
                    {unit.name}
                  </Text>
                </TouchableOpacity>
              ))
            )}
          </>
        ) : null}

        <TouchableOpacity
          style={styles.saveButton}
          onPress={handleAddFamily}
          disabled={loading || uploadingPhoto}
        >
          {loading || uploadingPhoto ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text style={styles.saveText}>Save Family</Text>
          )}
        </TouchableOpacity>

      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#090e1a' },
  form: { padding: 20 },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#f0f4fc', marginBottom: 10, marginTop: 15 },
  label: { fontSize: 13, fontWeight: '600', color: '#94a7c6', marginBottom: 5 },
  input: { backgroundColor: '#101a2e', borderRadius: 12, padding: 14, fontSize: 15, marginBottom: 15, borderWidth: 1, borderColor: '#1c2d4c', color: '#f0f4fc' },
  option: { backgroundColor: '#101a2e', padding: 14, borderRadius: 12, marginBottom: 8, borderWidth: 1.5, borderColor: '#1c2d4c' },
  optionSelected: { borderColor: '#3b82f6', backgroundColor: 'rgba(59, 130, 246, 0.15)' },
  optionText: { fontSize: 15, color: '#94a7c6' },
  optionTextSelected: { color: '#ffffff', fontWeight: 'bold' },
  noUnits: { color: '#627694', fontSize: 14, marginBottom: 10 },
  saveButton: { backgroundColor: '#2b6cb0', padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 15, marginBottom: 30, shadowColor: '#2b6cb0', shadowOpacity: 0.35, shadowRadius: 8, elevation: 4 },
  saveText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
  photoPicker: { alignSelf: 'center', marginBottom: 20 },
  photoPreview: { width: 120, height: 120, borderRadius: 60, borderWidth: 3, borderColor: '#2b6cb0' },
  photoPlaceholder: { width: 120, height: 120, borderRadius: 60, backgroundColor: '#101a2e', justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#2b6cb0', borderStyle: 'dashed' },
  photoPlaceholderText: { fontSize: 40 },
  photoPlaceholderLabel: { fontSize: 11, color: '#94a7c6', marginTop: 4 },
  errorBox: { backgroundColor: 'rgba(239, 68, 68, 0.15)', borderWidth: 1, borderColor: '#ef4444', borderRadius: 12, padding: 14, marginBottom: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  errorText: { color: '#fca5a5', fontSize: 13, flex: 1 },
  retryBtn: { backgroundColor: '#ef4444', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  retryBtnText: { color: 'white', fontSize: 12, fontWeight: '700' },
});