import { useRouter } from 'expo-router';
import { addDoc, collection, getDocs, query, where } from 'firebase/firestore';
import { useState } from 'react';
import { ScrollView, ActivityIndicator, Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { db } from '../../firebaseConfig';

export default function AddWardScreen() {
  const router = useRouter();

  const [wardNumber, setWardNumber] = useState(1);
  const [loading, setLoading] = useState(false);

 async function handleAddWard() {
  setLoading(true);

  try {
    const q = query(
      collection(db, 'wards'),
      where('order', '==', wardNumber)
    );

    const snapshot = await getDocs(q);

    if (!snapshot.empty) {
      Alert.alert(
        'Already Exists',
        `Ward ${wardNumber} already exists.`
      );
      return;
    }

    await addDoc(collection(db, 'wards'), {
      name: `Ward ${wardNumber}`,
      order: wardNumber,
      createdAt: new Date().toISOString(),
    });

    Alert.alert(
      'Success',
      `Ward ${wardNumber} added successfully.`
    );

    router.back();

  } catch (error) {
    Alert.alert('Error', 'Failed to add ward');
  } finally {
    setLoading(false);
  }
}

  return (
    <View style={styles.container}>
      <View style={styles.form}>
       <Text style={styles.label}>Ward Number</Text>

<ScrollView
  style={styles.wardNumberList}
  showsVerticalScrollIndicator={true}
>
  {Array.from({ length: 30 }, (_, index) => index + 1).map((number) => (
    <TouchableOpacity
      key={number}
      style={[
        styles.wardNumberButton,
        wardNumber === number && styles.selectedWardNumber,
      ]}
      onPress={() => setWardNumber(number)}
    >
      <Text
        style={[
          styles.wardNumberText,
          wardNumber === number && styles.selectedWardNumberText,
        ]}
      >
        Ward {number}
      </Text>
    </TouchableOpacity>
  ))}
</ScrollView>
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
  wardNumberList: {
  height: 250,
  marginBottom: 15,
},

wardNumberButton: {
  backgroundColor: 'white',
  padding: 14,
  borderRadius: 10,
  marginBottom: 8,
  borderWidth: 1,
  borderColor: '#ddd',
},

selectedWardNumber: {
  backgroundColor: '#1a4c8b',
  borderColor: '#1a4c8b',
},

wardNumberText: {
  fontSize: 16,
  color: '#1a4c8b',
  textAlign: 'center',
  fontWeight: '600',
},

selectedWardNumberText: {
  color: 'white',
},
});