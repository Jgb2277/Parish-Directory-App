import * as ImagePicker from 'expo-image-picker';
import { Image, StyleSheet, Text, View, TextInput, TouchableOpacity, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { useState, useEffect } from 'react';
import { useRouter } from 'expo-router';
import { collection, addDoc, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../firebaseConfig';
import { uploadImageToCloudinary } from '../../cloudinaryConfig';

export default function AddFamilyScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [wards, setWards] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);
  const [selectedWardId, setSelectedWardId] = useState('');
  const [selectedWardName, setSelectedWardName] = useState('');
  const [selectedUnitId, setSelectedUnitId] = useState('');
  const [selectedUnitName, setSelectedUnitName] = useState('');
  const [familyName, setFamilyName] = useState('');
  const [houseName, setHouseName] = useState('');
  const [head, setHead] = useState('');
  const [phone1, setPhone1] = useState('');
  const [phone2, setPhone2] = useState('');
  const [email, setEmail] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  useEffect(() => { fetchWards(); }, []);

  useEffect(() => {
    if (selectedWardId) {
      fetchUnits(selectedWardId);
      setSelectedUnitId('');
      setSelectedUnitName('');
    }
  }, [selectedWardId]);

  async function fetchWards() {
    try {
      const snapshot = await getDocs(collection(db, 'wards'));
      setWards(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    } catch (error) { console.log('Error:', error); }
  }

  async function fetchUnits(wardId: string) {
    try {
      const q = query(collection(db, 'units'), where('wardId', '==', wardId));
      const snapshot = await getDocs(q);
      setUnits(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    } catch (error) { console.log('Error:', error); }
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

  async function handleAddFamily() {
    if (!familyName || !houseName || !head || !phone1 || !selectedWardId || !selectedUnitId) {
      Alert.alert('Error', 'Please fill all required fields and select ward and unit');
      return;
    }

    setLoading(true);
    try {
      let finalPhotoUrl = '';
      if (photoUri) {
        setUploadingPhoto(true);
        try {
          finalPhotoUrl = await uploadImageToCloudinary(photoUri);
        } catch (error) {
          Alert.alert('Warning', 'Photo upload failed but family will be saved without photo');
        } finally {
          setUploadingPhoto(false);
        }
      }

      await addDoc(collection(db, 'families'), {
        familyName,
        houseName,
        head,
        phone1,
        phone2,
        email,
        wardId: selectedWardId,
        wardName: selectedWardName,
        unitId: selectedUnitId,
        unitName: selectedUnitName,
        photoUrl: finalPhotoUrl,
        memberCount: 0,
        members: [],
        createdAt: new Date().toISOString(),
      });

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
    <ScrollView style={styles.container}>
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

        <Text style={styles.label}>Head of Family *</Text>
        <TextInput style={styles.input} placeholder="e.g. John Mathew" value={head} onChangeText={setHead} />

        <Text style={styles.label}>Phone 1 *</Text>
        <TextInput style={styles.input} placeholder="+91 98765 43210" value={phone1} onChangeText={setPhone1} keyboardType="phone-pad" />

        <Text style={styles.label}>Phone 2</Text>
        <TextInput style={styles.input} placeholder="Optional" value={phone2} onChangeText={setPhone2} keyboardType="phone-pad" />

        <Text style={styles.label}>Email</Text>
        <TextInput style={styles.input} placeholder="Optional" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />

        <Text style={styles.sectionTitle}>Select Ward *</Text>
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
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  form: { padding: 20 },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#1a4c8b', marginBottom: 10, marginTop: 15 },
  label: { fontSize: 13, fontWeight: '600', color: '#555', marginBottom: 5 },
  input: { backgroundColor: 'white', borderRadius: 10, padding: 14, fontSize: 15, marginBottom: 15, elevation: 2, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, color: '#333' },
  option: { backgroundColor: 'white', padding: 14, borderRadius: 10, marginBottom: 8, elevation: 2, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, borderWidth: 2, borderColor: 'transparent' },
  optionSelected: { borderColor: '#1a4c8b', backgroundColor: '#eef3fb' },
  optionText: { fontSize: 15, color: '#333' },
  optionTextSelected: { color: '#1a4c8b', fontWeight: 'bold' },
  noUnits: { color: '#888', fontSize: 14, marginBottom: 10 },
  saveButton: { backgroundColor: '#1a4c8b', padding: 16, borderRadius: 10, alignItems: 'center', marginTop: 15, marginBottom: 30 },
  saveText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
  photoPicker: { alignSelf: 'center', marginBottom: 20 },
  photoPreview: { width: 120, height: 120, borderRadius: 60, borderWidth: 3, borderColor: '#1a4c8b' },
  photoPlaceholder: { width: 120, height: 120, borderRadius: 60, backgroundColor: 'white', justifyContent: 'center', alignItems: 'center', borderWidth: 3, borderColor: '#1a4c8b', borderStyle: 'dashed' },
  photoPlaceholderText: { fontSize: 40 },
  photoPlaceholderLabel: { fontSize: 11, color: '#888', marginTop: 4 },
});