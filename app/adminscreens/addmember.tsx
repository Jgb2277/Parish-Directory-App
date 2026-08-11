  import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  updateDoc,
} from 'firebase/firestore';
import { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { db } from '../../firebaseConfig';

  export default function AddMemberScreen() {
    const router = useRouter();
    const { familyId, familyName } = useLocalSearchParams();
    const [loading, setLoading] = useState(false);

    const [fullName, setFullName] = useState('');
    const [baptismName, setBaptismName] = useState('');
    const [role, setRole] = useState('');
    const [occupation, setOccupation] = useState('');
    const [dob, setDob] = useState('');
    const [marriageDate, setMarriageDate] = useState('');

    const roles = ['Father', 'Mother', 'Son', 'Daughter', 'Grandfather', 'Grandmother', 'Other'];

async function handleAddMember() {
    console.log('🔥 ADD MEMBER BUTTON PRESSED');
  if (!familyId || !fullName || !role) {
    Alert.alert(
      'Error',
      'Family information is missing. Please go back and select a family.'
    );
    return;
  }

  setLoading(true);

  try {
const memberRef = await addDoc(collection(db, 'members'), {
  familyId: familyId as string,
  fullName,
  baptismName,
  role,
  occupation,
  dob,
  marriageDate,
  createdAt: new Date().toISOString(),
});

console.log('✅ MEMBER CREATED:', memberRef.id);

// Update family member count
const familyRef = doc(db, 'families', familyId as string);
const familySnapshot = await getDoc(familyRef);

if (familySnapshot.exists()) {
  const familyData = familySnapshot.data();

  const currentCount = familyData.memberCount || 0;

  await updateDoc(familyRef, {
    memberCount: currentCount + 1,
  });

  console.log(
    '✅ MEMBER COUNT UPDATED:',
    currentCount + 1
  );
}
      Alert.alert(
        'Success',
        'Member added successfully',
        [
          {
            text: 'Add Another',
            onPress: () => {
              setFullName('');
              setBaptismName('');
              setRole('');
              setOccupation('');
              setDob('');
              setMarriageDate('');
            },
          },
          {
            text: 'Done',
            onPress: () => router.back(),
          },
        ]
      );

    } catch (error: any) {
        console.log('❌ ADD MEMBER ERROR:', error);
        console.log('❌ ERROR CODE:', error?.code);
        console.log('❌ ERROR MESSAGE:', error?.message);
      Alert.alert(
        'Error',
      error?.message || 'Failed to add member'
      );
      console.log(error);
    } finally {
      setLoading(false);
    }
  }

    return (
      <ScrollView style={styles.container}>
        <View style={styles.form}>
          <Text style={styles.familyTitle}>{familyName as string}</Text>

          <Text style={styles.label}>Full Name *</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. John Mathew Pulickal"
            value={fullName}
            onChangeText={setFullName}
          />

          <Text style={styles.label}>Baptism Name</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Johannan"
            value={baptismName}
            onChangeText={setBaptismName}
          />

          <Text style={styles.label}>Role *</Text>
          <View style={styles.rolesContainer}>
            {roles.map((r) => (
              <TouchableOpacity
                key={r}
                style={[styles.roleBtn, role === r && styles.roleBtnSelected]}
                onPress={() => setRole(r)}
              >
                <Text style={[styles.roleBtnText, role === r && styles.roleBtnTextSelected]}>
                  {r}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>Occupation</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Engineer / Studying - Class 10"
            value={occupation}
            onChangeText={setOccupation}
          />

          <Text style={styles.label}>Date of Birth</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. 15 Jan 1975"
            value={dob}
            onChangeText={setDob}
          />

          <Text style={styles.label}>Marriage Date</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. 20 May 2000 (leave empty if not married)"
            value={marriageDate}
            onChangeText={setMarriageDate}
          />

          <TouchableOpacity
            style={styles.saveButton}
            onPress={handleAddMember}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text style={styles.saveText}>Add Member</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#eef6ff' },
    form: { padding: 20 },
    familyTitle: { fontSize: 18, fontWeight: 'bold', color: '#1a4c8b', marginBottom: 20 },
    label: { fontSize: 13, fontWeight: '600', color: '#555', marginBottom: 5 },
    input: { backgroundColor: 'white', borderRadius: 10, padding: 14, fontSize: 15, marginBottom: 15, elevation: 2, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, color: '#333' },
    rolesContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 15 },
    roleBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: 'white', borderWidth: 2, borderColor: '#ddd' },
    roleBtnSelected: { backgroundColor: '#1a4c8b', borderColor: '#1a4c8b' },
    roleBtnText: { fontSize: 14, color: '#555' },
    roleBtnTextSelected: { color: 'white', fontWeight: 'bold' },
    saveButton: { backgroundColor: '#1a4c8b', padding: 16, borderRadius: 10, alignItems: 'center', marginTop: 10, marginBottom: 30 },
    saveText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
  });