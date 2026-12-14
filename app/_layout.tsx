import { useColorScheme } from '@/hooks/use-color-scheme';
import { Stack, useRouter, useSegments } from 'expo-router';
import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router/react-navigation";
import { StatusBar } from 'expo-status-bar';
import { onAuthStateChanged } from 'firebase/auth';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ImageBackground, StyleSheet, View } from 'react-native';
import 'react-native-reanimated';
import { auth } from '../firebaseConfig';

function ChurchHeaderBackground() {
  return (
    <ImageBackground
      source={require('../assets/images/header.png')}
      style={styles.headerBackground}
      imageStyle={styles.headerBackgroundImage}
      resizeMode="cover"
    >
      <View style={styles.headerOverlay} pointerEvents="none" />
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  headerBackground: {
    flex: 1,
    justifyContent: 'center',
  },
  headerBackgroundImage: {
    resizeMode: 'cover',
    transform: [{ scale: 1.05 }],
  },
  headerOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
  },
});

const commonHeaderOptions = {
  headerBackButtonDisplayMode: 'minimal' as const,
  headerTransparent: true,
  headerTintColor: 'white',
  headerShadowVisible: false,
};

const solidAdminHeaderOptions = {
  headerBackButtonDisplayMode: 'minimal' as const,
  headerStyle: { backgroundColor: '#0d182b' },
  headerTintColor: '#ffffff',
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
        const { doc, getDoc } = await import('firebase/firestore');
        const { db } = await import('../firebaseConfig');

        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (cancelled) return;

        if (!userDoc.exists()) {
          // A user with no Firestore profile is NEVER an admin
          if (!inLogin && !inRegister && !inForgotPassword) {
            setRouteReady(false);
            router.replace('/login');
          } else {
            setRouteReady(true);
          }
          return;
        }

        const userData = userDoc.data();
        const isAdmin = userData?.role === 'admin' && userData?.status === 'approved';
        const status = userData?.status;

        if (status === 'pending') {
          if (!inPending) {
            setRouteReady(false);
            router.replace('/pending');
          } else {
            setRouteReady(true);
          }
        } else if (status === 'rejected') {
          if (!inLogin && !inForgotPassword) {
            setRouteReady(false);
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

          if (inLogin || inRegister || inPending || inForgotPassword) {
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
        <ActivityIndicator size="large" color="#3b82f6" />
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
          <ActivityIndicator size="large" color="#3b82f6" />
        </View>
      )}
      <StatusBar style="light" />
    </ThemeProvider>
  );
}

const gateStyles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    backgroundColor: '#090e1a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  overlayScreen: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#090e1a',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 999,
  },
});