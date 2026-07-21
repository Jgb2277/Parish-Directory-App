import { StyleSheet, Text, View, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { signOut } from 'firebase/auth';
import { auth } from '../../firebaseConfig';



export default function ProfileScreen() {
  const router = useRouter();

  async function handleLogout() {
  try {
    await signOut(auth);
    router.replace('/login');
  } catch (error) {
    console.log('Logout error:', error);
  }
}

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.photoPlaceholder}>
          <Text style={styles.photoEmoji}>👤</Text>
        </View>
        <Text style={styles.name}>John Mathew</Text>
        <Text style={styles.family}>Pulickal House — Ward 1, Unit 1</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Account</Text>

        <TouchableOpacity style={styles.option}>
          <Text style={styles.optionIcon}>🖼️</Text>
          <Text style={styles.optionText}>Change Family Photo</Text>
          <Text style={styles.arrow}>›</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.option}>
          <Text style={styles.optionIcon}>✏️</Text>
          <Text style={styles.optionText}>Edit Family Details</Text>
          <Text style={styles.arrow}>›</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.option}>
          <Text style={styles.optionIcon}>🔑</Text>
          <Text style={styles.optionText}>Change Password</Text>
          <Text style={styles.arrow}>›</Text>
        </TouchableOpacity>

      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>App</Text>

        <TouchableOpacity style={styles.option}>
          <Text style={styles.optionIcon}>ℹ️</Text>
          <Text style={styles.optionText}>About Church</Text>
          <Text style={styles.arrow}>›</Text>
        </TouchableOpacity>

      </View>

      <View style={styles.section}>
      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
  <Text style={styles.logoutText}>Log Out</Text>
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
  photoPlaceholder: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: '#2e6db4',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: 'white',
    marginBottom: 12,
  },
  photoEmoji: {
    fontSize: 40,
  },
  name: {
    color: 'white',
    fontSize: 20,
    fontWeight: 'bold',
  },
  family: {
    color: '#cce0ff',
    fontSize: 13,
    marginTop: 4,
  },
  section: {
    margin: 15,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#888',
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  option: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    elevation: 1,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 3,
  },
  optionIcon: {
    fontSize: 20,
    marginRight: 12,
  },
  optionText: {
    fontSize: 15,
    color: '#333',
    flex: 1,
  },
  arrow: {
    fontSize: 20,
    color: '#aaa',
  },
  logoutButton: {
    backgroundColor: '#ff3b30',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
  },
  logoutText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
});