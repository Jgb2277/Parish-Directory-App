import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { DEFAULT_CHURCH_ID } from '../constants/church';
import { auth, db } from '../firebaseConfig';

export function useIsAdmin() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setIsAdmin(false);
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (!userDoc.exists()) {
          // A missing user document must NEVER grant admin access
          setIsAdmin(false);
          return;
        }

        const data = userDoc.data();
        const hasAdminRole = data?.role === 'admin';
        const isApproved = data?.status === 'approved';

        // Auto-backfill churchId for legitimate admin accounts if missing
        if (hasAdminRole && isApproved && !data?.churchId) {
          try {
            await updateDoc(doc(db, 'users', user.uid), {
              churchId: DEFAULT_CHURCH_ID,
            });
            data.churchId = DEFAULT_CHURCH_ID;
          } catch (backfillErr) {
            console.error('Failed to backfill admin churchId:', backfillErr);
          }
        }

        setIsAdmin(Boolean(hasAdminRole && isApproved));
      } catch (error) {
        console.error('Error verifying admin status:', error);
        setIsAdmin(false);
      } finally {
        setLoading(false);
      }
    });

    return unsubscribe;
  }, []);

  return { isAdmin, loading };
}
