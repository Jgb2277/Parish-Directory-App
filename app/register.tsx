import { useRouter } from 'expo-router';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import {
  collection,
  doc,
  getDocs,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ImageBackground,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { auth, db } from '../firebaseConfig';

export default function RegisterScreen() {
  const router = useRouter();

  // User details
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [familyName, setFamilyName] = useState('');
  const [password, setPassword] = useState('');

  // Ward / Unit
  const [wards, setWards] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);

  const [selectedWardId, setSelectedWardId] = useState('');
  const [selectedWardName, setSelectedWardName] = useState('');

  const [selectedUnitId, setSelectedUnitId] = useState('');
  const [selectedUnitName, setSelectedUnitName] = useState('');

  const [loading, setLoading] = useState(false);
  const [loadingWards, setLoadingWards] = useState(true);
  const [loadingUnits, setLoadingUnits] = useState(false);

  // Load wards when screen opens
  useEffect(() => {
    fetchWards();
  }, []);

  // Load units whenever ward changes
  useEffect(() => {
    if (selectedWardId) {
      fetchUnits(selectedWardId);
    } else {
      setUnits([]);
      setSelectedUnitId('');
      setSelectedUnitName('');
    }
  }, [selectedWardId]);

  async function fetchWards() {
    try {
      setLoadingWards(true);

      const snapshot = await getDocs(collection(db, 'wards'));

      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      setWards(data);
    } catch (error) {
      console.log('Error fetching wards:', error);
      Alert.alert('Error', 'Unable to load wards');
    } finally {
      setLoadingWards(false);
    }
  }

  async function fetchUnits(wardId: string) {
    try {
      setLoadingUnits(true);

      const q = query(
        collection(db, 'units'),
        where('wardId', '==', wardId)
      );

      const snapshot = await getDocs(q);

      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      setUnits(data);

      // Reset previously selected unit
      setSelectedUnitId('');
      setSelectedUnitName('');
    } catch (error) {
      console.log('Error fetching units:', error);
      Alert.alert('Error', 'Unable to load units');
    } finally {
      setLoadingUnits(false);
    }
  }

  async function handleRegister() {
    if (
      !fullName ||
      !email ||
      !phone ||
      !familyName ||
      !password ||
      !selectedWardId ||
      !selectedUnitId
    ) {
      Alert.alert(
        'Error',
        'Please fill all required fields and select your ward and unit'
      );
      return;
    }

    setLoading(true);

    try {
      // Create Firebase Authentication account
      const userCredential =
        await createUserWithEmailAndPassword(
          auth,
          email,
          password
        );

      const user = userCredential.user;

      // Save registration request
      await setDoc(doc(db, 'users', user.uid), {
        fullName,
        email,
        phone,

        // Family information
        familyName,

        // Location relationships
        wardId: selectedWardId,
        wardName: selectedWardName,

        unitId: selectedUnitId,
        unitName: selectedUnitName,

        // Account information
        role: 'user',
        status: 'pending',

        createdAt: new Date().toISOString(),
      });

      console.log('✅ REGISTRATION CREATED');
      console.log('User ID:', user.uid);
      console.log('Family:', familyName);
      console.log('Ward ID:', selectedWardId);
      console.log('Ward:', selectedWardName);
      console.log('Unit ID:', selectedUnitId);
      console.log('Unit:', selectedUnitName);

      Alert.alert(
        'Request Submitted',
        'Your access request has been sent to the parish admin. You will be notified once approved.',
        [
          {
            text: 'OK',
            onPress: () => router.replace('/pending'),
          },
        ]
      );
    } catch (error: any) {
      console.log('Registration error:', error);

      if (error.code === 'auth/email-already-in-use') {
        Alert.alert(
          'Error',
          'This email is already registered'
        );
      } else if (error.code === 'auth/weak-password') {
        Alert.alert(
          'Error',
          'Password must be at least 6 characters'
        );
      } else {
        Alert.alert(
          'Error',
          'Something went wrong. Please try again.'
        );
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView
      style={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <ImageBackground
              source={require('../assets/images/header.png')}
                style={styles.header}
                imageStyle={styles.headerImage}
              >

      {/* HEADER */}
          <View style={styles.headerOverlay} />
          
            <View style={styles.headerContent}>
          <Text style={styles.churchName}>
            Marth Mariam Forane Church
          </Text>

          <Text style={styles.location}>
            Thuruthy
          </Text>

          <Text style={styles.title}>
            Request Access
          </Text>

          <Text style={styles.subtitle}>
            Fill in your details to request parish directory access
          </Text>
        </View>
</ImageBackground>
  

      {/* FORM */}
      <View style={styles.form}>

        {/* Full Name */}
        <Text style={styles.label}>
          Full Name *
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Your full name"
          placeholderTextColor="#aaa"
          value={fullName}
          onChangeText={setFullName}
        />

        {/* Email */}
        <Text style={styles.label}>
          Email *
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Your email address"
          placeholderTextColor="#aaa"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />

        {/* Phone */}
        <Text style={styles.label}>
          Phone Number *
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Your phone number"
          placeholderTextColor="#aaa"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />

        {/* Family Name */}
        <Text style={styles.label}>
          Family Name *
        </Text>

        <TextInput
          style={styles.input}
          placeholder="e.g. Pulickal Family"
          placeholderTextColor="#aaa"
          value={familyName}
          onChangeText={setFamilyName}
        />

        {/* WARD */}
        <Text style={styles.sectionTitle}>
          Select Ward *
        </Text>

        {loadingWards ? (
          <ActivityIndicator
            color="#1a4c8b"
            style={{ marginVertical: 15 }}
          />
        ) : (
          wards.map((ward) => (
            <TouchableOpacity
              key={ward.id}
              style={[
                styles.option,
                selectedWardId === ward.id &&
                  styles.optionSelected,
              ]}
              onPress={() => {
                setSelectedWardId(ward.id);
                setSelectedWardName(ward.name);
              }}
            >
              <Text
                style={[
                  styles.optionText,
                  selectedWardId === ward.id &&
                    styles.optionTextSelected,
                ]}
              >
                {ward.name}
              </Text>
            </TouchableOpacity>
          ))
        )}

        {/* UNIT */}
        {selectedWardId && (
          <>
            <Text style={styles.sectionTitle}>
              Select Unit *
            </Text>

            {loadingUnits ? (
              <ActivityIndicator
                color="#1a4c8b"
                style={{ marginVertical: 15 }}
              />
            ) : units.length === 0 ? (
              <Text style={styles.noUnits}>
                No units found for this ward
              </Text>
            ) : (
              units.map((unit) => (
                <TouchableOpacity
                  key={unit.id}
                  style={[
                    styles.option,
                    selectedUnitId === unit.id &&
                      styles.optionSelected,
                  ]}
                  onPress={() => {
                    setSelectedUnitId(unit.id);
                    setSelectedUnitName(unit.name);
                  }}
                >
                  <Text
                    style={[
                      styles.optionText,
                      selectedUnitId === unit.id &&
                        styles.optionTextSelected,
                    ]}
                  >
                    {unit.name}
                  </Text>
                </TouchableOpacity>
              ))
            )}
          </>
        )}

        {/* Password */}
        <Text style={styles.label}>
          Password *
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Create a password (min 6 characters)"
          placeholderTextColor="#aaa"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />

        {/* SUBMIT */}
        <TouchableOpacity
          style={styles.registerButton}
          onPress={handleRegister}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text style={styles.registerText}>
              Submit Request
            </Text>
          )}
        </TouchableOpacity>

        {/* SIGN IN */}
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Text style={styles.backText}>
            Already have access? Sign In
          </Text>
        </TouchableOpacity>

      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#eef6ff',
  },

 header: {
    backgroundColor: '#1a4c8b',
    paddingTop: 120,
    paddingBottom: 35,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 325,
    overflow: 'hidden',
  },
     headerImage: {
      resizeMode: 'cover',
      transform: [{ scale: 1.05 }],
    },
    headerOverlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: 'rgba(0, 0, 0, 0.35)',
    },
  headerContent: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 55,
  },

  title: {
    color: 'white',
    fontSize: 30,
    fontWeight: 'bold',
    textAlign: 'center',
  },

  subtitle: {
    color: 'white',
    fontSize: 20,
    marginTop: 6,
    textAlign: 'center',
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

  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1a4c8b',
    marginTop: 5,
    marginBottom: 10,
  },

  option: {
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

  optionSelected: {
    borderColor: '#1a4c8b',
    backgroundColor: '#eef3fb',
  },

  optionText: {
    fontSize: 15,
    color: '#333',
  },

  optionTextSelected: {
    color: '#1a4c8b',
    fontWeight: 'bold',
  },

  noUnits: {
    color: '#888',
    fontSize: 14,
    marginBottom: 10,
  },

  registerButton: {
    backgroundColor: '#1a4c8b',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 15,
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