import { StyleSheet, Text, View, TextInput, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { collection, addDoc, getDocs } from 'firebase/firestore';
import { db } from '../../firebaseConfig';

export default function AddWardScreen() {
  const router = useRouter();
  const [wardName, setWardName] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleAddWard() {
    if (!wardName) {
      Alert.alert('Error', 'Please enter ward name');
      return;
    }

    setLoading(true);
    try {
      const snapshot = await getDocs(collection(db, 'wards'));
      const order = snapshot.docs.length + 1;

      await addDoc(collection(db, 'wards'), {
        name: wardName,
        order: order,
        createdAt: new Date().toISOString(),
      });

      Alert.alert('Success', 'Ward added successfully', [
        { text: 'OK', onPress: () => router.back() }
      ]);
    } catch (error) {
      Alert.alert('Error', 'Failed to add ward');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.form}>
        <Text style={styles.label}>Ward Name *</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Ward 2"
          value={wardName}
          onChangeText={setWardName}
        />

        <TouchableOpacity
          style={styles.saveButton}
          onPress={handleAddWard}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text style={styles.saveText}>Save Ward</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#eef6ff',
  },
  form: {
    padding: 20,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#555',
    marginBottom: 5,
  },
  input: {
    backgroundColor: 'white',
    borderRadius: 10,
    padding: 14,
    fontSize: 15,
    marginBottom: 15,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    color: '#333',
  },
  saveButton: {
    backgroundColor: '#1a4c8b',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 10,
  },
  saveText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
});