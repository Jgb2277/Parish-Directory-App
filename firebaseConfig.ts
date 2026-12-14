import { getApp, getApps, initializeApp } from 'firebase/app';
import * as firebaseAuth from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const firebaseConfig = {
  apiKey: "AIzaSyB5PRxYOBU5aVsxSQ2cuwSE9_BRsA38hgQ",
  authDomain: "marthmariamchurch-28927.firebaseapp.com",
  projectId: "marthmariamchurch-28927",
  storageBucket: "marthmariamchurch-28927.firebasestorage.app",
  messagingSenderId: "182888780199",
  appId: "1:182888780199:web:48d75d2aac1e33ba7ae682",
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

function getFirebaseAuth() {
  if (Platform.OS === 'web') {
    return firebaseAuth.getAuth(app);
  }

  const getReactNativePersistence = (firebaseAuth as any).getReactNativePersistence;
  if (typeof getReactNativePersistence === 'function') {
    try {
      const initializedAuth = firebaseAuth.initializeAuth(app, {
        persistence: getReactNativePersistence(AsyncStorage),
      });
      if (__DEV__) {
        console.log('[Firebase Auth] Initialized with AsyncStorage persistence');
      }
      return initializedAuth;
    } catch (err: any) {
      if (err?.code === 'auth/already-initialized') {
        if (__DEV__) {
          console.log('[Firebase Auth] Initialized with AsyncStorage persistence (reused existing instance)');
        }
        return firebaseAuth.getAuth(app);
      }
      if (__DEV__) {
        console.warn(
          '[Firebase Auth] WARNING: Fell back to default getAuth() (memory persistence):',
          err?.code || err?.message || err
        );
      }
      return firebaseAuth.getAuth(app);
    }
  }

  if (__DEV__) {
    console.warn(
      '[Firebase Auth] WARNING: Fell back to default getAuth() (memory persistence): getReactNativePersistence is not exported by firebase/auth in this runtime'
    );
  }
  return firebaseAuth.getAuth(app);
}

export const auth = getFirebaseAuth();
export const db = getFirestore(app);
export const storage = getStorage(app);