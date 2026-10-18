import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: "AIzaSyB5PRxYOBU5aVsxSQ2cuwSE9_BRsA38hgQ",
  authDomain: "marthmariamchurch-28927.firebaseapp.com",
  projectId: "marthmariamchurch-28927",
  storageBucket: "marthmariamchurch-28927.firebasestorage.app",
  messagingSenderId: "182888780199",
  appId: "1:182888780199:web:48d75d2aac1e33ba7ae682",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);