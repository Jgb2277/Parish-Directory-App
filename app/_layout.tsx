import { useColorScheme } from '@/hooks/use-color-scheme';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { onAuthStateChanged } from 'firebase/auth';
import { useEffect, useState } from 'react';
import { ImageBackground, StyleSheet, View } from 'react-native';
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
      <View style={styles.headerOverlay} />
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
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
  },
});

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const router = useRouter();
  const segments = useSegments();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);  
      setLoading(false);
    });
    return unsubscribe;
  }, []);

 useEffect(() => {
    if (loading) return;

    const inAuthGroup = segments[0] === '(tabs)';
    const inPending = segments[0] === 'pending';
    const inAdmin = segments[0] === 'admin';
    const inLogin = segments[0] === 'login';
    const inRegister = segments[0] === 'register';

    if (!user) {
      if (!inLogin && !inRegister) {
        router.replace('/login');
      }
      return;
    }

    const checkUserStatus = async () => {
      const { doc, getDoc } = await import('firebase/firestore');
      const { db } = await import('../firebaseConfig');
      
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      
      if (!userDoc.exists()) {
        // Admin — only redirect if on login/register/pending
        if (inLogin || inRegister || inPending) {
          router.replace('/(tabs)');
        }
        return;
      }

      const userData = userDoc.data();

      if (userData.status === 'pending') {
        if (!inPending) router.replace('/pending');
      } else if (userData.status === 'approved') {
        if (inLogin || inRegister || inPending) {
          router.replace('/(tabs)');
        }
      } else if (userData.status === 'rejected') {
        if (!inLogin) router.replace('/login');
      }
    };

    checkUserStatus();
  }, [user, loading]);

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="register" options={{ headerShown: false }} />
        <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
        <Stack.Screen name="directory" options={{ title: '', headerBackTitle: 'Back', headerStyle: { backgroundColor: 'transparent' }, headerBackground: () => <ChurchHeaderBackground />, headerTintColor: 'white', headerShadowVisible: false }} />
        <Stack.Screen name="units" options={{ title: '', headerBackTitle: 'Back', headerStyle: { backgroundColor: '#1a4c8b' }, headerTintColor: 'white', headerShadowVisible: false }} />
        <Stack.Screen name="families" options={{ title: '', headerBackTitle: 'Back', headerStyle: { backgroundColor: '#1a4c8b' }, headerTintColor: 'white', headerShadowVisible: false }} />
        <Stack.Screen name="familydetail" options={{ title: '', headerBackTitle: 'Back', headerStyle: { backgroundColor: '#1a4c8b' }, headerTintColor: 'white', headerShadowVisible: false }} />
        <Stack.Screen name="masstimings" options={{ title: '', headerBackTitle: 'Back', headerStyle: { backgroundColor: 'transparent' }, headerBackground: () => <ChurchHeaderBackground />, headerTintColor: 'white', headerShadowVisible: false, gestureEnabled: true, }} />
        <Stack.Screen name="events" options={{ title: '', headerBackTitle: 'Back', headerStyle: { backgroundColor: 'transparent' }, headerBackground: () => <ChurchHeaderBackground />, headerTintColor: 'white', headerShadowVisible: false, gestureEnabled: true, }} />
        <Stack.Screen name="announcements" options={{ title: '', headerBackTitle: 'Back', headerStyle: { backgroundColor: 'transparent' }, headerBackground: () => <ChurchHeaderBackground />, headerTintColor: 'white', headerShadowVisible: false, gestureEnabled: true, }} />
        <Stack.Screen name="pending" options={{ headerShown: false }} />
        <Stack.Screen 
        name="admin" 
        options={{ 
          title: 'Admin Panel',
          headerBackTitle: 'Back',
          headerStyle: { backgroundColor: 'transparent' },
          headerBackground: () => <ChurchHeaderBackground />,
          headerTintColor: 'white',
          headerShadowVisible: false,
        }} 
      />
      <Stack.Screen 
  name="adminscreens/addfamily" 
  options={{ 
    title: 'Add Family',
    headerBackTitle: 'Back',
    headerStyle: { backgroundColor: '#1a4c8b' },
    headerTintColor: 'white',
    headerShadowVisible: false,
  }} 
/>
<Stack.Screen 
  name="adminscreens/addward" 
  options={{ 
    title: 'Add Ward',
    headerBackTitle: 'Back',
    headerStyle: { backgroundColor: '#1a4c8b' },
    headerTintColor: 'white',
    headerShadowVisible: false,
  }} 
/>
<Stack.Screen 
  name="adminscreens/addunit" 
  options={{ 
    title: 'Add Unit',
    headerBackTitle: 'Back',
    headerStyle: { backgroundColor: '#1a4c8b' },
    headerTintColor: 'white',
    headerShadowVisible: false,
  }} 
/>
<Stack.Screen 
  name="adminscreens/managedata" 
  options={{ 
    title: 'Manage Data',
    headerBackTitle: 'Back',
    headerStyle: { backgroundColor: '#1a4c8b' },
    headerTintColor: 'white',
    headerShadowVisible: false,
  }} 
/>
<Stack.Screen 
  name="adminscreens/addmember" 
  options={{ 
    title: 'Add Member',
    headerBackTitle: 'Back',
    headerStyle: { backgroundColor: '#1a4c8b' },
    headerTintColor: 'white',
    headerShadowVisible: false,
  }} 
/>
<Stack.Screen 
  name="adminscreens/addannouncement" 
  options={{ 
    title: 'Post Announcement',
    headerBackTitle: 'Back',
    headerStyle: { backgroundColor: '#1a4c8b' },
    headerTintColor: 'white',
    headerShadowVisible: false,
  }} 
/>
<Stack.Screen 
  name="adminscreens/addevent" 
  options={{ 
    title: 'Add Event',
    headerBackTitle: 'Back',
    headerStyle: { backgroundColor: '#1a4c8b' },
    headerTintColor: 'white',
    headerShadowVisible: false,
  }} 
/>
<Stack.Screen 
  name="adminscreens/addmasstiming" 
  options={{ 
    title: 'Mass Timings',
    headerBackTitle: 'Back',
    headerStyle: { backgroundColor: '#1a4c8b' },
    headerTintColor: 'white',
    headerShadowVisible: false,
  }} 
/>
<Stack.Screen 
  name="adminscreens/manageofficials" 
  options={{ 
    title: 'Manage Officials',
    headerBackTitle: 'Back',
    headerStyle: { backgroundColor: '#1a4c8b' },
    headerTintColor: 'white',
    headerShadowVisible: false,
  }} 
/>
<Stack.Screen 
  name="help" 
  options={{ 
    title: 'Need Help?',
    headerBackTitle: 'Back',
    headerStyle: { backgroundColor: '#1a4c8b' },
    headerTintColor: 'white',
    headerShadowVisible: false,
  }} 
/>
<Stack.Screen 
  name="adminscreens/managecontacts" 
  options={{ 
    title: 'Manage Contacts',
    headerBackTitle: 'Back',
    headerStyle: { backgroundColor: '#1a4c8b' },
    headerTintColor: 'white',
    headerShadowVisible: false,
  }} 
/>
      </Stack>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}