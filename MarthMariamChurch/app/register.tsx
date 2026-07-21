import { StyleSheet, Text, View, TextInput, TouchableOpacity, ActivityIndicator, Alert, ScrollView } from 'react-native';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebaseConfig';

export default function RegisterScreen() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [familyName, setFamilyName] = useState('');
  const [houseName, setHouseName] = useState('');
  const [wardName, setWardName] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleRegister() {
    if (!fullName || !email || !phone || !familyName || !password) {
      Alert.alert('Error', 'Please fill all required fields');
      return;
    }

    setLoading(true);
    try {
      // Create user in Firebase Auth
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      // Save user details in Firestore
      await setDoc(doc(db, 'users', user.uid), {
        fullName,
        email,
        phone,
        familyName,
        houseName,
        wardName,
        role: 'user',
        status: 'pending',
        createdAt: new Date().toISOString(),
      });

      Alert.alert(
        'Request Submitted',
        'Your access request has been sent to the parish admin. You will be notified once approved.',
        [{ text: 'OK', onPress: () => router.replace('/pending') }]
      );

    } catch (error: any) {
      if (error.code === 'auth/email-already-in-use') {
        Alert.alert('Error', 'This email is already registered');
      } else if (error.code === 'auth/weak-password') {
        Alert.alert('Error', 'Password must be at least 6 characters');
      } else {
        Alert.alert('Error', 'Something went wrong. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView style={styles.container}>

      <View style={styles.header}>
        <Text style={styles.churchName}>Marth Mariam Forane Church</Text>
        <Text style={styles.location}>Thuruthy</Text>
      </View>

      <View style={styles.form}>
        <Text style={styles.title}>Request Access</Text>
        <Text style={styles.subtitle}>Fill in your details to request parish directory access</Text>

        <Text style={styles.label}>Full Name *</Text>
        <TextInput
          style={styles.input}
          placeholder="Your full name"
          placeholderTextColor="#aaa"
          value={fullName}
          onChangeText={setFullName}
        />

        <Text style={styles.label}>Email *</Text>
        <TextInput
          style={styles.input}
          placeholder="Your email address"
          placeholderTextColor="#aaa"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />

        <Text style={styles.label}>Phone Number *</Text>
        <TextInput
          style={styles.input}
          placeholder="Your phone number"
          placeholderTextColor="#aaa"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />

        <Text style={styles.label}>Family Name *</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Mathew Family"
          placeholderTextColor="#aaa"
          value={familyName}
          onChangeText={setFamilyName}
        />

        <Text style={styles.label}>House Name</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Pulickal House"
          placeholderTextColor="#aaa"
          value={houseName}
          onChangeText={setHouseName}
        />

        <Text style={styles.label}>Ward Name</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Ward 1"
          placeholderTextColor="#aaa"
          value={wardName}
          onChangeText={setWardName}
        />

        <Text style={styles.label}>Password *</Text>
        <TextInput
          style={styles.input}
          placeholder="Create a password (min 6 characters)"
          placeholderTextColor="#aaa"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />

        <TouchableOpacity
          style={styles.registerButton}
          onPress={handleRegister}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text style={styles.registerText}>Submit Request</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Text style={styles.backText}>Already have access? Sign In</Text>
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
  header: {
    backgroundColor: '#1a4c8b',
    paddingTop: 60,
    paddingBottom: 30,
    alignItems: 'center',
  },
  churchName: {
    color: 'white',
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  location: {
    color: '#cce0ff',
    fontSize: 14,
    marginTop: 5,
  },
  form: {
    padding: 25,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#1a4c8b',
    marginBottom: 5,
  },
  subtitle: {
    fontSize: 13,
    color: '#888',
    marginBottom: 20,
    lineHeight: 20,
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
  registerButton: {
    backgroundColor: '#1a4c8b',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 5,
  },
  registerText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  backButton: {
    marginTop: 20,
    alignItems: 'center',
    marginBottom: 30,
  },
  backText: {
    color: '#1a4c8b',
    fontSize: 14,
  },
});