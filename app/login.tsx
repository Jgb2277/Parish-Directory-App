import { useRouter } from 'expo-router';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { useState } from 'react';
import { ActivityIndicator, Alert, ImageBackground, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { auth } from '../firebaseConfig';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const insets = useSafeAreaInsets();

  async function handleLogin() {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      Alert.alert('Error', 'Please enter email and password');
      return;
    }

    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, trimmedEmail, password);
    } catch {
      Alert.alert('Login Failed', 'Invalid email or password');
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
      {/* Header */}
      <ImageBackground
        source={require('../assets/images/header.png')}
        style={[styles.header, { paddingTop: Math.max(insets.top, 20) + 40 }]}
        imageStyle={styles.headerImage}
      >
        <View style={styles.headerOverlay} pointerEvents="none" />
        <Text style={styles.churchName}>Marth Mariam Forane Church</Text>
        <Text style={styles.location}>Thuruthy</Text>
      </ImageBackground>

      {/* Login Form */}
      <View style={styles.form}>
        <Text style={styles.title}>Welcome Back</Text>
        <Text style={styles.subtitle}>Sign in to continue to parish directory</Text>

        <TextInput
          style={styles.input}
          placeholder="Email"
          placeholderTextColor="#627694"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />

        <TextInput
          style={styles.input}
          placeholder="Password"
          placeholderTextColor="#627694"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />

        <TouchableOpacity
          style={[styles.loginButton, loading && styles.loginButtonDisabled]}
          onPress={handleLogin}
          disabled={loading}
          activeOpacity={0.8}
        >
          {loading ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text style={styles.loginText}>Sign In</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.registerButton}
          onPress={() => router.push('/register')}
          activeOpacity={0.7}
        >
          <Text style={styles.registerText}>
            New parishioner? <Text style={styles.registerTextBold}>Request Access</Text>
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.forgotButton}
          onPress={() => router.push('/forgotpassword')}
          activeOpacity={0.7}
        >
          <Text style={styles.forgotText}>Forgot Password?</Text>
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
    paddingBottom: 35,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 220,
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
    marginTop: 5,
    letterSpacing: 0.5,
  },
  form: {
    padding: 24,
    marginTop: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#f0f4fc',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#94a7c6',
    marginBottom: 24,
  },
  input: {
    backgroundColor: '#101a2e',
    borderRadius: 12,
    padding: 15,
    fontSize: 15,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#1c2d4c',
    color: '#f0f4fc',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  loginButton: {
    backgroundColor: '#2b6cb0',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
    shadowColor: '#2b6cb0',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  loginButtonDisabled: {
    opacity: 0.6,
  },
  loginText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '700',
  },
  registerButton: {
    marginTop: 24,
    alignItems: 'center',
  },
  registerText: {
    color: '#94a7c6',
    fontSize: 14,
  },
  registerTextBold: {
    color: '#3b82f6',
    fontWeight: '700',
  },
  forgotButton: {
    marginTop: 14,
    alignItems: 'center',
  },
  forgotText: {
    color: '#3b82f6',
    fontSize: 14,
    fontWeight: '600',
  },
});
