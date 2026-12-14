import { useColorScheme } from '@/hooks/use-color-scheme';
import { Stack, useRouter, useSegments } from 'expo-router';
import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router/react-navigation";
import { StatusBar } from 'expo-status-bar';
import { onAuthStateChanged } from 'firebase/auth';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import 'react-native-reanimated';
import { Theme } from '../constants/theme';
import { auth } from '../firebaseConfig';

const commonHeaderOptions = {
  headerBackButtonDisplayMode: 'minimal' as const,
  headerTransparent: true,
  headerTintColor: Theme.colors.textPrimary,
  headerShadowVisible: false,
};

const solidAdminHeaderOptions = {
  headerBackButtonDisplayMode: 'minimal' as const,
  headerStyle: { backgroundColor: Theme.colors.surfaceSubtle },
  headerTintColor: Theme.colors.textPrimary,
  headerShadowVisible: false,
};


export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const router = useRouter();
  const segments = useSegments();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [routeReady, setRouteReady] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (loading) return;

    const inPending = segments[0] === 'pending';
    const inVerifyEmail = (segments[0] as string) === 'verifyemail';
    const inLogin = segments[0] === 'login';
    const inRegister = segments[0] === 'register';
    const inForgotPassword = segments[0] === 'forgotpassword';
    const isAdminRoute = segments[0] === 'admin' || segments[0] === 'adminscreens';

    if (!user) {
      if (!inLogin && !inRegister && !inForgotPassword) {
        setRouteReady(false);
        router.replace('/login');
      } else {
        setRouteReady(true);
      }
      return;
    }

    let cancelled = false;

    const checkUserStatus = async () => {
      try {
        const { doc, getDoc, updateDoc } = await import('firebase/firestore');
        const { db } = await import('../firebaseConfig');

        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (cancelled) return;

        if (!userDoc.exists()) {
          // A user with no Firestore profile is NEVER an admin.
          // Allow remaining on login, register, verifyemail, or forgotpassword without looping.
          if (!inLogin && !inRegister && !inForgotPassword && !inVerifyEmail) {
            setRouteReady(false);
            try {
              const { signOut } = await import('firebase/auth');
              await signOut(auth);
            } catch {}
            router.replace('/login');
          } else {
            setRouteReady(true);
          }
          return;
        }

        const userData = userDoc.data();
        const isAdminRole = userData?.role === 'admin';
        const isAdmin = isAdminRole && userData?.status === 'approved';
        const status = userData?.status;

        if (status === 'pending') {
          const needsEmailVerification = !isAdminRole && !user.emailVerified;
          if (needsEmailVerification) {
            if (!inVerifyEmail) {
              setRouteReady(false);
              router.replace('/verifyemail' as any);
            } else {
              setRouteReady(true);
            }
          } else {
            if (!isAdminRole && user.emailVerified && userData?.emailVerified !== true) {
              try {
                await updateDoc(doc(db, 'users', user.uid), {
                  emailVerified: true,
                });
              } catch (syncErr) {
                console.warn('Unable to sync emailVerified field:', syncErr);
              }
            }
            if (!inPending) {
              setRouteReady(false);
              router.replace('/pending');
            } else {
              setRouteReady(true);
            }
          }
        } else if (status === 'rejected') {
          if (inRegister) {
            // Allow register.tsx to complete rejected -> pending re-application without interruption
            setRouteReady(true);
          } else if (!inLogin && !inForgotPassword) {
            setRouteReady(false);
            try {
              const { signOut } = await import('firebase/auth');
              await signOut(auth);
            } catch {}
            router.replace('/login');
          } else {
            setRouteReady(true);
          }
        } else if (status === 'approved') {
          // Block non-admin users from accessing /admin or /adminscreens/*
          if (isAdminRoute && !isAdmin) {
            setRouteReady(false);
            router.replace('/(tabs)');
            return;
          }

          if (inLogin || inRegister || inPending || inVerifyEmail || inForgotPassword) {
            setRouteReady(false);
            router.replace('/(tabs)');
          } else {
            setRouteReady(true);
          }
        } else {
          // Unknown status fallback
          if (!inLogin && !inRegister && !inForgotPassword) {
            setRouteReady(false);
            router.replace('/login');
          } else {
            setRouteReady(true);
          }
        }
      } catch (error) {
        console.warn('Error verifying user status:', error);
        if (cancelled) return;
        // Fail-safe: never grant elevated privileges on error
        if (isAdminRoute) {
          router.replace('/(tabs)');
        }
        setRouteReady(true);
      }
    };

    checkUserStatus();

    return () => {
      cancelled = true;
    };
  }, [user, loading, segments]);

  if (loading) {
    return (
      <View style={gateStyles.loadingScreen}>
        <ActivityIndicator size="large" color={Theme.colors.accent} />
        <StatusBar style="light" />
      </View>
    );
  }

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="register" options={{ headerShown: false }} />
        <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
        <Stack.Screen
          name="directory"
          options={{
            ...commonHeaderOptions,
            title: '',
          }}
        />
        <Stack.Screen name="units" options={{ title: '', ...commonHeaderOptions }} />
        <Stack.Screen name="families" options={{ title: '', ...commonHeaderOptions }} />
        <Stack.Screen name="familydetail" options={{ title: '', ...commonHeaderOptions }} />
        <Stack.Screen name="masstimings" options={{ title: '', ...commonHeaderOptions }} />
        <Stack.Screen name="events" options={{ title: '', ...commonHeaderOptions }} />
        <Stack.Screen name="announcements" options={{ title: '', ...commonHeaderOptions }} />
        <Stack.Screen name="pending" options={{ headerShown: false }} />
        <Stack.Screen name="verifyemail" options={{ headerShown: false }} />
        <Stack.Screen name="admin" options={{ headerShown: false }} />
        <Stack.Screen name="forgotpassword" options={{ headerShown: false }} />
        <Stack.Screen
          name="adminscreens/addfamily"
          options={{
            title: 'Add Family',
            ...solidAdminHeaderOptions,
          }}
        />
        <Stack.Screen
          name="adminscreens/addward"
          options={{
            title: 'Add Ward',
            ...solidAdminHeaderOptions,
          }}
        />
        <Stack.Screen
          name="adminscreens/addunit"
          options={{
            title: 'Add Unit',
            ...solidAdminHeaderOptions,
          }}
        />
        <Stack.Screen
          name="adminscreens/managedata"
          options={{
            title: 'Manage Data',
            ...solidAdminHeaderOptions,
          }}
        />
        <Stack.Screen
          name="adminscreens/addmember"
          options={{
            title: 'Add Member',
            ...solidAdminHeaderOptions,
          }}
        />
        <Stack.Screen
          name="adminscreens/addannouncement"
          options={{
            title: 'Post Announcement',
            ...solidAdminHeaderOptions,
          }}
        />
        <Stack.Screen
          name="adminscreens/addevent"
          options={{
            title: 'Add Event',
            ...solidAdminHeaderOptions,
          }}
        />
        <Stack.Screen
          name="adminscreens/addmasstiming"
          options={{
            title: 'Mass Timings',
            ...solidAdminHeaderOptions,
          }}
        />
        <Stack.Screen
          name="adminscreens/manageofficials"
          options={{
            title: 'Manage Officials',
            ...solidAdminHeaderOptions,
          }}
        />
        <Stack.Screen
          name="help"
          options={{
            title: 'Need Help?',
            ...solidAdminHeaderOptions,
          }}
        />
        <Stack.Screen
          name="adminscreens/managecontacts"
          options={{
            title: 'Manage Contacts',
            ...solidAdminHeaderOptions,
          }}
        />
      </Stack>
      {!routeReady && (
        <View style={gateStyles.overlayScreen}>
          <ActivityIndicator size="large" color={Theme.colors.accent} />
        </View>
      )}
      <StatusBar style="light" />
    </ThemeProvider>
  );
}

const gateStyles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    backgroundColor: Theme.colors.bg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  overlayScreen: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Theme.colors.bg,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 999,
  },
});