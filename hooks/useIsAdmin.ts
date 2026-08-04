import { useState, useEffect } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebaseConfig';

export function useIsAdmin() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkAdmin();
  }, []);

  async function checkAdmin() {
    try {
      const user = auth.currentUser;
      if (!user) {
        setIsAdmin(false);
        return;
      }
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      // No Firestore doc = admin
      setIsAdmin(!userDoc.exists());
    } catch (error) {
      setIsAdmin(false);
    } finally {
      setLoading(false);
    }
  }

  return { isAdmin, loading };
}