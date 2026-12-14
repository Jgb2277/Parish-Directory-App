import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { useState } from 'react';
import {
  Alert,
  Image,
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
import { AppButton } from '@/components/ui/AppButton';
import { Theme } from '@/constants/theme';
import { auth, db } from '../firebaseConfig';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null);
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
      const userCredential = await signInWithEmailAndPassword(auth, trimmedEmail, password);
      const signedInUser = userCredential.user;

      try {
        const userDoc = await getDoc(doc(db, 'users', signedInUser.uid));
        if (!userDoc.exists()) {
          try {
            await signOut(auth);
          } catch {}
          Alert.alert(
            'Registration Not Found',
            'Your previous access request was declined or removed by an administrator. Please submit a new Request Access form using this email and password.',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Request Access', onPress: () => router.push('/register') },
            ]
          );
          return;
        }

        const userData = userDoc.data();
        if (userData?.status === 'rejected') {
          try {
            await signOut(auth);
          } catch {}
          Alert.alert(
            'Previous Request Declined',
            'Your previous access request was declined. Would you like to submit a new request?',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Request Access', onPress: () => router.push('/register') },
            ]
          );
          return;
        }

        if (userData?.role !== 'admin' && userData?.status === 'pending') {
          if (!signedInUser.emailVerified) {
            router.replace('/verifyemail' as any);
            return;
          }
          if (userData?.emailVerified !== true) {
            try {
              await updateDoc(doc(db, 'users', signedInUser.uid), {
                emailVerified: true,
              });
            } catch {}
          }
          router.replace('/pending');
          return;
        }
      } catch {
        // Root auth listener handles routing cleanly if profile lookup is deferred
      }
    } catch {
      Alert.alert('Login Failed', 'Invalid email or password');
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={{
          paddingTop: Math.max(insets.top, Theme.spacing.md) + Theme.spacing.xs,
          paddingBottom: Math.max(insets.bottom, Theme.spacing.xl) + 24,
        }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Framed Unobstructed Church Photograph */}
        <View style={styles.photoFrame}>
          <Image
            source={require('../assets/images/header.png')}
            style={styles.photoImage}
            resizeMode="cover"
          />
        </View>

        {/* Church Identity Below Photograph */}
        <View style={styles.identitySection}>
          <Text style={styles.microLabel}>THURUTHY · KOTTAYAM</Text>
          <Text style={styles.churchName}>Marth Mariam Forane Church</Text>
          <Text style={styles.churchSubtitle}>Parish Directory & Community</Text>
        </View>

        <View style={styles.divider} />

        {/* Sign In Form */}
        <View style={styles.form}>
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Email Address</Text>
            <TextInput
              style={[
                styles.input,
                focusedField === 'email' && styles.inputFocused,
              ]}
              placeholder="name@example.com"
              placeholderTextColor={Theme.colors.textMuted}
              value={email}
              onChangeText={setEmail}
              onFocus={() => setFocusedField('email')}
              onBlur={() => setFocusedField(null)}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Password</Text>
            <View
              style={[
                styles.passwordWrap,
                focusedField === 'password' && styles.inputFocused,
              ]}
            >
              <TextInput
                style={styles.passwordInput}
                placeholder="Enter your password"
                placeholderTextColor={Theme.colors.textMuted}
                value={password}
                onChangeText={setPassword}
                onFocus={() => setFocusedField('password')}
                onBlur={() => setFocusedField(null)}
                secureTextEntry={!showPassword}
                returnKeyType="done"
                onSubmitEditing={handleLogin}
              />
              <Pressable
                onPress={() => setShowPassword((prev) => !prev)}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                style={styles.eyeButton}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={Theme.colors.textSecondary}
                />
              </Pressable>
            </View>
          </View>

          <AppButton
            label="Sign In"
            onPress={handleLogin}
            variant="primary"
            loading={loading}
            disabled={loading}
            fullWidth
            style={styles.submitButton}
          />

          <View style={styles.linksContainer}>
            <Pressable
              onPress={() => router.push('/forgotpassword')}
              style={({ pressed }) => [styles.linkRow, pressed && { opacity: 0.7 }]}
              accessibilityRole="button"
            >
              <Text style={styles.forgotText}>Forgot Password?</Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/register')}
              style={({ pressed }) => [styles.linkRow, pressed && { opacity: 0.7 }]}
              accessibilityRole="button"
            >
              <Text style={styles.registerText}>
                New parishioner? <Text style={styles.registerTextAccent}>Request Access</Text>
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Theme.colors.bg,
  },
  container: {
    flex: 1,
    backgroundColor: Theme.colors.bg,
  },
  photoFrame: {
    marginHorizontal: 20,
    marginTop: 12,
    height: 210,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(244, 241, 234, 0.12)',
    backgroundColor: Theme.colors.surface,
  },
  photoImage: {
    width: '100%',
    height: '100%',
  },
  identitySection: {
    paddingHorizontal: Theme.spacing.xl,
    paddingTop: 20,
  },
  microLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.4,
    color: Theme.colors.accent,
    marginBottom: 6,
  },
  churchName: {
    ...Theme.typography.heroTitle,
    color: Theme.colors.textPrimary,
  },
  churchSubtitle: {
    ...Theme.typography.body,
    color: Theme.colors.textSecondary,
    marginTop: 4,
  },
  divider: {
    height: 1,
    backgroundColor: Theme.colors.border,
    marginHorizontal: Theme.spacing.xl,
    marginVertical: 20,
  },
  form: {
    paddingHorizontal: Theme.spacing.xl,
  },
  fieldGroup: {
    marginBottom: Theme.spacing.lg,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    color: Theme.colors.textSecondary,
    marginBottom: 8,
  },
  input: {
    height: 50,
    backgroundColor: Theme.colors.surface,
    borderRadius: Theme.radius.md,
    paddingHorizontal: Theme.spacing.lg,
    fontSize: 15,
    color: Theme.colors.textPrimary,
    borderWidth: 1,
    borderColor: Theme.colors.border,
  },
  passwordWrap: {
    height: 50,
    backgroundColor: Theme.colors.surface,
    borderRadius: Theme.radius.md,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: Theme.spacing.lg,
    paddingRight: Theme.spacing.xs,
  },
  passwordInput: {
    flex: 1,
    height: '100%',
    fontSize: 15,
    color: Theme.colors.textPrimary,
  },
  eyeButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputFocused: {
    borderColor: Theme.colors.borderStrong,
    backgroundColor: Theme.colors.surfaceElevated,
  },
  submitButton: {
    marginTop: Theme.spacing.sm,
  },
  linksContainer: {
    marginTop: Theme.spacing.xl,
    alignItems: 'center',
    gap: Theme.spacing.xs,
  },
  linkRow: {
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Theme.spacing.md,
  },
  forgotText: {
    fontSize: 14,
    fontWeight: '500',
    color: Theme.colors.textSecondary,
  },
  registerText: {
    fontSize: 14,
    color: Theme.colors.textSecondary,
  },
  registerTextAccent: {
    color: Theme.colors.accent,
    fontWeight: '600',
  },
});
