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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DEFAULT_CHURCH_ID } from '../../constants/church';
import { db } from '../../firebaseConfig';

export default function AddMemberScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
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
    if (!familyId) {
      Alert.alert(
        'Missing Family',
        'Family information is missing. Please go back and select a family.'
      );
      return;
    }

    if (!fullName.trim() || !role) {
      Alert.alert(
        'Required Fields',
        'Please enter the member\'s full name and select their role in the family.'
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
        churchId: DEFAULT_CHURCH_ID,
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
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 24 }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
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
  container: { flex: 1, backgroundColor: '#090e1a' },
  form: { padding: 20 },
  familyTitle: { fontSize: 18, fontWeight: 'bold', color: '#f0f4fc', marginBottom: 20 },
  label: { fontSize: 13, fontWeight: '600', color: '#94a7c6', marginBottom: 5 },
  input: { backgroundColor: '#101a2e', borderRadius: 12, padding: 14, fontSize: 15, marginBottom: 15, borderWidth: 1, borderColor: '#1c2d4c', color: '#f0f4fc' },
  rolesContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 15 },
  roleBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: '#101a2e', borderWidth: 1.5, borderColor: '#1c2d4c' },
  roleBtnSelected: { backgroundColor: '#2b6cb0', borderColor: '#3b82f6' },
  roleBtnText: { fontSize: 14, color: '#94a7c6' },
  roleBtnTextSelected: { color: 'white', fontWeight: 'bold' },
  saveButton: { backgroundColor: '#2b6cb0', padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 10, marginBottom: 30, shadowColor: '#2b6cb0', shadowOpacity: 0.35, shadowRadius: 8, elevation: 4 },
  saveText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
});