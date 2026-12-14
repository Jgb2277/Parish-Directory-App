import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { signOut } from 'firebase/auth';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '../components/ui/AppButton';
import { GroupedCard } from '../components/ui/GroupedCard';
import { Theme } from '../constants/theme';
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
            <Ionicons name="time-outline" size={32} color={Theme.colors.warning} />
          </View>

          <Text style={styles.microLabel}>APPROVAL PENDING</Text>
          <Text style={styles.title}>Awaiting Parish Verification</Text>
          <Text style={styles.message}>
            Your access request has been received. A parish administrator at Marth
            Mariam Forane Church will review and approve your account shortly.
          </Text>

          <View style={styles.infoBox}>
            <Ionicons
              name="information-circle-outline"
              size={18}
              color={Theme.colors.accent}
            />
            <View style={styles.infoTextCol}>
              <Text style={styles.infoTitle}>Need Assistance?</Text>
              <Text style={styles.infoBody}>
                For urgent requests, please contact the Parish Office directly.
              </Text>
            </View>
          </View>
        </GroupedCard>

        <View style={styles.footerAction}>
          <AppButton
            label="Sign Out"
            icon="log-out-outline"
            variant="secondary"
            onPress={handleLogout}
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
    backgroundColor: Theme.colors.warningSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Theme.spacing.lg,
  },
  microLabel: {
    color: Theme.colors.warning,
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
  infoBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Theme.spacing.sm,
    backgroundColor: Theme.colors.surfaceElevated,
    borderRadius: Theme.radius.md,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    padding: Theme.spacing.md,
  },
  infoTextCol: {
    flex: 1,
  },
  infoTitle: {
    color: Theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  infoBody: {
    color: Theme.colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  footerAction: {
    marginTop: Theme.spacing.xl,
  },
});
