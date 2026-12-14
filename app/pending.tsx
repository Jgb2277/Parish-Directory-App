import { useRouter } from 'expo-router';
import { signOut } from 'firebase/auth';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { auth } from '../firebaseConfig';

export default function PendingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  async function handleLogout() {
    try {
      await signOut(auth);
      router.replace('/login');
    } catch (error: any) {
      console.error('Logout error:', error?.code, error?.message, error);
      Alert.alert('Error', error?.message || 'Failed to sign out. Please try again.');
    }
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.scrollContent,
        { paddingBottom: Math.max(insets.bottom, 20) + 24 }
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 20) + 24 }]}>
        <Text style={styles.churchName}>Marth Mariam Forane Church</Text>
        <Text style={styles.location}>Thuruthy</Text>
      </View>

      <View style={styles.content}>
        <Text style={styles.emoji}>⏳</Text>
        <Text style={styles.title}>Request Pending</Text>
        <Text style={styles.message}>
          Your access request has been submitted to the parish administration.
          You will receive access once your parish registration is verified and approved.
        </Text>
        <View style={styles.infoCard}>
          <Text style={styles.contactTitle}>Need Assistance?</Text>
          <Text style={styles.contactText}>
            For urgent requests, please contact the Parish Office.
          </Text>
        </View>

        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleLogout}
          activeOpacity={0.8}
        >
          <Text style={styles.logoutText}>Sign Out</Text>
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
  scrollContent: {
    flexGrow: 1,
  },
  header: {
    backgroundColor: '#0d182b',
    paddingBottom: 28,
    paddingHorizontal: 20,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#172a45',
  },
  churchName: {
    color: 'white',
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  location: {
    color: '#93c5fd',
    fontSize: 14,
    marginTop: 5,
    letterSpacing: 0.5,
  },
  content: {
    flex: 1,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 56,
    marginBottom: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#f0f4fc',
    marginBottom: 12,
  },
  message: {
    fontSize: 15,
    color: '#94a7c6',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 20,
    paddingHorizontal: 10,
  },
  infoCard: {
    backgroundColor: '#101a2e',
    borderRadius: 14,
    padding: 18,
    width: '100%',
    marginBottom: 28,
    borderWidth: 1,
    borderColor: '#1c2d4c',
    alignItems: 'center',
  },
  contactTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#d4af37',
    marginBottom: 4,
  },
  contactText: {
    fontSize: 13,
    color: '#94a7c6',
    textAlign: 'center',
    lineHeight: 18,
  },
  logoutButton: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 36,
    paddingVertical: 14,
    borderRadius: 12,
    shadowColor: '#ef4444',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  logoutText: {
    color: 'white',
    fontSize: 15,
    fontWeight: '700',
  },
});
