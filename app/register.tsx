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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DEFAULT_CHURCH_ID } from '../constants/church';
import { auth, db } from '../firebaseConfig';
import { sortUnits, sortWards } from '../utils/sort';

export default function RegisterScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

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

      setWards(sortWards(data));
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

      setUnits(sortUnits(data));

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
    const trimmedEmail = email.trim();
    if (
      !fullName ||
      !trimmedEmail ||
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
          trimmedEmail,
          password
        );

      const user = userCredential.user;

      // Save registration request
      await setDoc(doc(db, 'users', user.uid), {
        fullName,
        email: trimmedEmail,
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
        churchId: DEFAULT_CHURCH_ID,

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
      contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 30 }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <ImageBackground
        source={require('../assets/images/header.png')}
        style={[styles.header, { paddingTop: Math.max(insets.top, 20) + 20 }]}
        imageStyle={styles.headerImage}
      >
        <View style={styles.headerOverlay} pointerEvents="none" />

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
    backgroundColor: '#090e1a',
  },

  header: {
    backgroundColor: '#0d182b',
    paddingBottom: 24,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 200,
    overflow: 'hidden',
  },
  headerImage: {
    resizeMode: 'cover',
    transform: [{ scale: 1.05 }],
  },
  headerOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(5, 10, 20, 0.65)',
  },
  headerContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  title: {
    color: '#f0f4fc',
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
    marginTop: 10,
  },

  subtitle: {
    color: '#94a7c6',
    fontSize: 13,
    marginTop: 4,
    textAlign: 'center',
    paddingHorizontal: 10,
  },
  churchName: {
    color: 'white',
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    paddingHorizontal: 20,
    letterSpacing: 0.3,
  },

  location: {
    color: '#93c5fd',
    fontSize: 14,
    marginTop: 3,
  },

  form: {
    padding: 24,
  },

  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#94a7c6',
    marginBottom: 6,
  },

  input: {
    backgroundColor: '#101a2e',
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: '#1c2d4c',
    color: '#f0f4fc',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#f0f4fc',
    marginTop: 12,
    marginBottom: 10,
  },

  option: {
    backgroundColor: '#101a2e',
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1.5,
    borderColor: '#1c2d4c',
  },

  optionSelected: {
    borderColor: '#3b82f6',
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
  },

  optionText: {
    fontSize: 15,
    color: '#94a7c6',
  },

  optionTextSelected: {
    color: '#ffffff',
    fontWeight: 'bold',
  },

  noUnits: {
    color: '#627694',
    fontSize: 14,
    marginBottom: 10,
  },

  registerButton: {
    backgroundColor: '#2b6cb0',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 16,
    shadowColor: '#2b6cb0',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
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
    color: '#3b82f6',
    fontSize: 14,
    fontWeight: '600',
  },
});