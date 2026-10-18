import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { signOut } from 'firebase/auth';
import { auth } from '../firebaseConfig';

export default function PendingScreen() {
  const router = useRouter();

  async function handleLogout() {
    await signOut(auth);
    router.replace('/login');
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.churchName}>Marth Mariam Forane Church</Text>
        <Text style={styles.location}>Thuruthy</Text>
      </View>

      <View style={styles.content}>
        <Text style={styles.emoji}>⏳</Text>
        <Text style={styles.title}>Request Pending</Text>
        <Text style={styles.message}>
          Your access request has been submitted to the parish admin. 
          You will be notified once your request is approved.
        </Text>
        <Text style={styles.contact}>
          For urgent queries contact:{'\n'}
          Parish Office: +91 XXXXX XXXXX
        </Text>

        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Text style={styles.logoutText}>Sign Out</Text>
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
  },
  location: {
    color: '#cce0ff',
    fontSize: 14,
    marginTop: 5,
  },
  content: {
    flex: 1,
    padding: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 60,
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1a4c8b',
    marginBottom: 15,
  },
  message: {
    fontSize: 15,
    color: '#555',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 20,
  },
  contact: {
    fontSize: 13,
    color: '#888',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 40,
  },
  logoutButton: {
    backgroundColor: '#ff3b30',
    paddingHorizontal: 40,
    paddingVertical: 14,
    borderRadius: 10,
  },
  logoutText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
});