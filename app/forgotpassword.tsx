import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { sendPasswordResetEmail } from 'firebase/auth';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '../components/ui/AppButton';
import { GroupedCard } from '../components/ui/GroupedCard';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { Theme } from '../constants/theme';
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
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader
        title="Reset Password"
        subtitle="Recover account access"
        showBack
        onBack={() => router.back()}
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, 20) + 28 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {sent ? (
            <GroupedCard style={styles.successCard}>
              <View style={styles.successIconWell}>
                <Ionicons
                  name="checkmark-circle-outline"
                  size={34}
                  color={Theme.colors.success}
                />
              </View>
              <Text style={styles.successTitle}>Reset Link Sent</Text>
              <Text style={styles.successBody}>
                If an account exists for{' '}
                <Text style={styles.emailHighlight}>{email.trim()}</Text>, you
                will receive a password reset link shortly.
              </Text>
              <Text style={styles.successHint}>
                Check your spam folder if it does not arrive within a few minutes.
              </Text>

              <AppButton
                label="Back to Sign In"
                onPress={() => router.replace('/login')}
                fullWidth
              />
            </GroupedCard>
          ) : (
            <GroupedCard style={styles.formCard}>
              <Text style={styles.heading}>Forgot your password?</Text>
              <Text style={styles.description}>
                Enter your registered email address and we will send a password
                reset link to restore access to your account.
              </Text>

              <Text style={styles.label}>Email Address</Text>
              <TextInput
                style={styles.input}
                placeholder="your@email.com"
                placeholderTextColor={Theme.colors.textMuted}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="send"
                onSubmitEditing={handleSendReset}
              />

              <AppButton
                label="Send Reset Link"
                icon="mail-outline"
                onPress={handleSendReset}
                loading={loading}
                disabled={loading}
                fullWidth
              />

              <Pressable
                style={({ pressed }) => [
                  styles.signInLink,
                  pressed && styles.pressedOpacity,
                ]}
                onPress={() => router.back()}
              >
                <Text style={styles.signInText}>
                  Remember your password?{' '}
                  <Text style={styles.signInAccent}>Sign In</Text>
                </Text>
              </Pressable>
            </GroupedCard>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Theme.colors.bg,
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Theme.spacing.lg,
    paddingTop: Theme.spacing.xl,
  },
  formCard: {
    padding: Theme.spacing.lg,
  },
  heading: {
    color: Theme.colors.textPrimary,
    fontSize: 20,
    fontWeight: '600',
    marginBottom: Theme.spacing.xs,
  },
  description: {
    color: Theme.colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
    marginBottom: Theme.spacing.xl,
  },
  label: {
    color: Theme.colors.textSecondary,
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 6,
  },
  input: {
    minHeight: 50,
    backgroundColor: Theme.colors.surfaceElevated,
    borderRadius: Theme.radius.md,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    paddingHorizontal: Theme.spacing.md,
    color: Theme.colors.textPrimary,
    fontSize: 15,
    marginBottom: Theme.spacing.lg,
  },
  signInLink: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Theme.spacing.md,
  },
  signInText: {
    color: Theme.colors.textSecondary,
    fontSize: 14,
  },
  signInAccent: {
    color: Theme.colors.accent,
    fontWeight: '600',
  },
  successCard: {
    padding: 24,
    alignItems: 'center',
  },
  successIconWell: {
    width: 68,
    height: 68,
    borderRadius: Theme.radius.full,
    backgroundColor: Theme.colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Theme.spacing.lg,
  },
  successTitle: {
    color: Theme.colors.textPrimary,
    fontSize: 20,
    fontWeight: '600',
    marginBottom: Theme.spacing.sm,
  },
  successBody: {
    color: Theme.colors.textSecondary,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: Theme.spacing.sm,
  },
  emailHighlight: {
    color: Theme.colors.textPrimary,
    fontWeight: '600',
  },
  successHint: {
    color: Theme.colors.textMuted,
    fontSize: 13,
    textAlign: 'center',
    marginBottom: Theme.spacing.xl,
  },
  pressedOpacity: {
    opacity: 0.72,
  },
});
