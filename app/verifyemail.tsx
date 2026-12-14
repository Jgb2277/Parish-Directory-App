import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { sendEmailVerification, signOut } from 'firebase/auth';
import { doc, updateDoc } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '../components/ui/AppButton';
import { GroupedCard } from '../components/ui/GroupedCard';
import { Theme } from '../constants/theme';
import { auth, db } from '../firebaseConfig';

export default function VerifyEmailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  async function handleCheckVerified() {
    if (checking) return;
    const currentUser = auth.currentUser;
    if (!currentUser) {
      router.replace('/login');
      return;
    }

    setChecking(true);
    try {
      await currentUser.reload();
      if (auth.currentUser?.emailVerified) {
        try {
          await updateDoc(doc(db, 'users', auth.currentUser.uid), {
            emailVerified: true,
          });
        } catch (syncErr) {
          console.warn('Unable to sync emailVerified field:', syncErr);
        }
        router.replace('/pending');
      } else {
        Alert.alert(
          'Not Verified Yet',
          'We could not confirm verification yet. Please open the link sent to your email inbox and try again.'
        );
      }
    } catch (error: any) {
      console.warn('Error checking verification status:', error?.code, error?.message || error);
      Alert.alert(
        'Verification Check Failed',
        error?.message || 'Unable to check verification status. Please try again.'
      );
    } finally {
      setChecking(false);
    }
  }

  async function handleResendEmail() {
    if (resending || cooldown > 0) return;
    const currentUser = auth.currentUser;
    if (!currentUser) {
      router.replace('/login');
      return;
    }

    setResending(true);
    try {
      await sendEmailVerification(currentUser);
      setCooldown(60);
      Alert.alert(
        'Verification Email Sent',
        `A new verification link has been sent to ${currentUser.email || 'your email address'}.`
      );
    } catch (error: any) {
      console.warn('Resend verification error:', error?.code, error?.message || error);
      if (error?.code === 'auth/too-many-requests') {
        Alert.alert(
          'Please Wait',
          'Too many verification emails were requested recently. Please wait a few minutes and check your inbox or spam folder.'
        );
      } else {
        Alert.alert(
          'Unable to Send',
          error?.message || 'Could not send verification email. Please try again shortly.'
        );
      }
    } finally {
      setResending(false);
    }
  }

  async function handleSignOut() {
    try {
      await signOut(auth);
      router.replace('/login');
    } catch (error: any) {
      console.error('Logout error:', error?.code, error?.message, error);
      Alert.alert('Error', error?.message || 'Failed to sign out. Please try again.');
    }
  }

  const userEmail = auth.currentUser?.email || 'your registered email address';

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top, 20) + Theme.spacing.xl,
            paddingBottom: Math.max(insets.bottom, 20) + Theme.spacing.xl,
          },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brandBlock}>
          <Text style={styles.churchEyebrow}>THURUTHY · KOTTAYAM</Text>
          <Text style={styles.churchName}>Marth Mariam Forane Church</Text>
        </View>

        <GroupedCard style={styles.card}>
          <View style={styles.iconWell}>
            <Ionicons
              name="mail-unread-outline"
              size={32}
              color={Theme.colors.accent}
            />
          </View>

          <Text style={styles.microLabel}>EMAIL VERIFICATION</Text>
          <Text style={styles.title}>Verify Your Email Address</Text>
          <Text style={styles.message}>
            We sent a verification link to{' '}
            <Text style={styles.emailHighlight}>{userEmail}</Text>. Please open the
            link in your inbox (or check your Spam/Junk folder) before continuing to
            administrator review.
          </Text>

          <View style={styles.actionsStack}>
            <AppButton
              label="I've Verified My Email"
              icon="checkmark-circle-outline"
              variant="primary"
              onPress={handleCheckVerified}
              loading={checking}
              disabled={checking || resending}
              fullWidth
            />

            <AppButton
              label={
                cooldown > 0
                  ? `Resend Available in ${cooldown}s`
                  : 'Resend Verification Email'
              }
              icon="refresh-outline"
              variant="secondary"
              onPress={handleResendEmail}
              loading={resending}
              disabled={resending || cooldown > 0 || checking}
              fullWidth
            />
          </View>
        </GroupedCard>

        <View style={styles.footerAction}>
          <AppButton
            label="Sign Out"
            icon="log-out-outline"
            variant="ghost"
            onPress={handleSignOut}
            disabled={checking || resending}
            fullWidth
          />
        </View>
      </ScrollView>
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
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: Theme.spacing.lg,
    justifyContent: 'space-between',
  },
  brandBlock: {
    alignItems: 'center',
    marginBottom: Theme.spacing.xl,
  },
  churchEyebrow: {
    color: Theme.colors.accent,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
    marginBottom: 4,
  },
  churchName: {
    color: Theme.colors.textPrimary,
    fontSize: 20,
    fontWeight: '600',
    textAlign: 'center',
  },
  card: {
    padding: 24,
    alignItems: 'center',
  },
  iconWell: {
    width: 68,
    height: 68,
    borderRadius: Theme.radius.full,
    backgroundColor: Theme.colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Theme.spacing.lg,
  },
  microLabel: {
    color: Theme.colors.accent,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    marginBottom: 6,
  },
  title: {
    color: Theme.colors.textPrimary,
    fontSize: 21,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: Theme.spacing.sm,
  },
  message: {
    color: Theme.colors.textSecondary,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: Theme.spacing.xl,
  },
  emailHighlight: {
    color: Theme.colors.textPrimary,
    fontWeight: '600',
  },
  actionsStack: {
    width: '100%',
    gap: Theme.spacing.md,
  },
  footerAction: {
    marginTop: Theme.spacing.xl,
  },
});
