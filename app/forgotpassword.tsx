import { useRouter } from 'expo-router';
import { sendPasswordResetEmail } from 'firebase/auth';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { auth } from '../firebaseConfig';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSendReset() {
    const trimmed = email.trim().toLowerCase();

    if (!trimmed) {
      Alert.alert('Required', 'Please enter your email address.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) {
      Alert.alert('Invalid Email', 'Please enter a valid email address.');
      return;
    }

    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, trimmed);
      setSent(true);
    } catch (error: any) {
      // For security, don't reveal whether email exists or not.
      // Firebase returns auth/user-not-found but we show the same success state.
      if (
        error.code === 'auth/user-not-found' ||
        error.code === 'auth/invalid-email'
      ) {
        // Still show success to prevent email enumeration attacks
        setSent(true);
      } else {
        Alert.alert(
          'Error',
          'Failed to send reset email. Please try again later.'
        );
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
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

          {/* Back button */}
          <TouchableOpacity
            style={[styles.backButton, { top: Math.max(insets.top, 20) + 10 }]}
            onPress={() => router.back()}
            activeOpacity={0.75}
          >
            <Text style={styles.backButtonText}>‹ Back</Text>
          </TouchableOpacity>

          <Text style={styles.churchName}>Marth Mariam Forane Church</Text>
          <Text style={styles.location}>Thuruthy</Text>
        </ImageBackground>

        {/* Form */}
        <View style={styles.form}>
          {sent ? (
            /* ── Success State ── */
            <View style={styles.successBox}>
              <Text style={styles.successIcon}>✉️</Text>
              <Text style={styles.successTitle}>Email Sent!</Text>
              <Text style={styles.successBody}>
                If an account exists for{' '}
                <Text style={styles.emailHighlight}>{email.trim()}</Text>, you
                will receive a password reset link shortly.
              </Text>
              <Text style={styles.successHint}>
                Check your spam folder if it doesn't arrive within a few minutes.
              </Text>

              <TouchableOpacity
                style={styles.backToLoginButton}
                onPress={() => router.replace('/login')}
                activeOpacity={0.8}
              >
                <Text style={styles.backToLoginText}>Back to Sign In</Text>
              </TouchableOpacity>
            </View>
          ) : (
            /* ── Input State ── */
            <>
              <Text style={styles.title}>Forgot Password?</Text>
              <Text style={styles.subtitle}>
                Enter your registered email address and we'll send you a link to
                reset your password.
              </Text>

              <Text style={styles.label}>Email Address</Text>
              <TextInput
                style={styles.input}
                placeholder="your@email.com"
                placeholderTextColor="#8c9ba5"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="send"
                onSubmitEditing={handleSendReset}
              />

              <TouchableOpacity
                style={[styles.sendButton, loading && styles.sendButtonDisabled]}
                onPress={handleSendReset}
                disabled={loading}
                activeOpacity={0.8}
              >
                {loading ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Text style={styles.sendButtonText}>Send Reset Email</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => router.back()}
                activeOpacity={0.7}
              >
                <Text style={styles.cancelText}>
                  Remember your password?{' '}
                  <Text style={styles.cancelTextBold}>Sign In</Text>
                </Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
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
  backButton: {
    position: 'absolute',
    left: 16,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  backButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '700',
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
    marginBottom: 28,
    lineHeight: 20,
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
    padding: 15,
    fontSize: 15,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#1c2d4c',
    color: '#f0f4fc',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  sendButton: {
    backgroundColor: '#2b6cb0',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#2b6cb0',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  sendButtonDisabled: {
    opacity: 0.6,
  },
  sendButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '700',
  },
  cancelButton: {
    marginTop: 24,
    alignItems: 'center',
  },
  cancelText: {
    color: '#94a7c6',
    fontSize: 14,
  },
  cancelTextBold: {
    color: '#3b82f6',
    fontWeight: '700',
  },
  // ── Success State ──
  successBox: {
    alignItems: 'center',
    paddingTop: 24,
  },
  successIcon: {
    fontSize: 56,
    marginBottom: 16,
  },
  successTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#f0f4fc',
    marginBottom: 12,
  },
  successBody: {
    fontSize: 15,
    color: '#94a7c6',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 12,
  },
  emailHighlight: {
    color: '#3b82f6',
    fontWeight: '700',
  },
  successHint: {
    fontSize: 13,
    color: '#627694',
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 18,
  },
  backToLoginButton: {
    backgroundColor: '#2b6cb0',
    paddingVertical: 16,
    paddingHorizontal: 48,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#2b6cb0',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  backToLoginText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '700',
  },
});
