import { StyleSheet, Text, View, TextInput, TouchableOpacity, ActivityIndicator, Alert, ScrollView } from 'react-native';
import { useState, useEffect } from 'react';
import { useRouter } from 'expo-router';
import { collection, addDoc, getDocs, query, where, orderBy } from 'firebase/firestore';
import { db } from '../../firebaseConfig';

export default function AddUnitScreen() {
  const router = useRouter();
  const [unitName, setUnitName] = useState('');
  const [selectedWardId, setSelectedWardId] = useState('');
  const [selectedWardName, setSelectedWardName] = useState('');
  const [wards, setWards] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchWards();
  }, []);

  async function fetchWards() {
    try {
      const snapshot = await getDocs(collection(db, 'wards'));
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setWards(data);
    } catch (error) {
      console.log('Error:', error);
    }
  }

  async function handleAddUnit() {
    if (!unitName || !selectedWardId) {
      Alert.alert('Error', 'Please fill all fields and select a ward');
      return;
    }

    setLoading(true);
    try {
      const q = query(
        collection(db, 'units'),
        where('wardId', '==', selectedWardId)
      );
      const snapshot = await getDocs(q);
      const order = snapshot.docs.length + 1;

      await addDoc(collection(db, 'units'), {
        name: unitName,
        wardId: selectedWardId,
        wardName: selectedWardName,
        order: order,
        createdAt: new Date().toISOString(),
      });

      Alert.alert('Success', 'Unit added successfully', [
        { text: 'OK', onPress: () => router.back() }
      ]);
    } catch (error) {
      Alert.alert('Error', 'Failed to add unit');
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.form}>

        <Text style={styles.label}>Unit Name *</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Unit 2"
          value={unitName}
          onChangeText={setUnitName}
        />

        <Text style={styles.label}>Select Ward *</Text>
        {wards.map((ward) => (
          <TouchableOpacity
            key={ward.id}
            style={[
              styles.wardOption,
              selectedWardId === ward.id && styles.wardOptionSelected
            ]}
            onPress={() => {
              setSelectedWardId(ward.id);
              setSelectedWardName(ward.name);
            }}
          >
            <Text style={[
              styles.wardOptionText,
              selectedWardId === ward.id && styles.wardOptionTextSelected
            ]}>
              {ward.name}
            </Text>
          </TouchableOpacity>
        ))}

        <TouchableOpacity
          style={styles.saveButton}
          onPress={handleAddUnit}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text style={styles.saveText}>Save Unit</Text>
          )}
        </TouchableOpacity>

      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  form: {
    padding: 20,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#555',
    marginBottom: 8,
    marginTop: 5,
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
  wardOption: {
    backgroundColor: 'white',
    padding: 14,
    borderRadius: 10,
    marginBottom: 8,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  wardOptionSelected: {
    borderColor: '#1a4c8b',
    backgroundColor: '#eef3fb',
  },
  wardOptionText: {
    fontSize: 15,
    color: '#333',
  },
  wardOptionTextSelected: {
    color: '#1a4c8b',
    fontWeight: 'bold',
  },
  saveButton: {
    backgroundColor: '#1a4c8b',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 15,
    marginBottom: 30,
  },
  saveText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
});