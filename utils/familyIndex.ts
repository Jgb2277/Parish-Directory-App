import { collection, doc, getDocs, setDoc } from 'firebase/firestore';
import { DEFAULT_CHURCH_ID } from '../constants/church';
import { auth, db } from '../firebaseConfig';

export interface FamilyIndexPayload {
  familyName?: string;
  houseName?: string;
  wardId?: string;
  wardName?: string;
  unitId?: string;
  unitName?: string;
  churchId?: string;
}

export async function syncSingleFamilyToIndex(
  familyId: string,
  data: FamilyIndexPayload
): Promise<void> {
  if (!familyId) return;

  await setDoc(
    doc(db, 'familyDirectoryIndex', familyId),
    {
      familyName: (data.familyName || '').trim(),
      houseName: (data.houseName || '').trim(),
      wardId: data.wardId || '',
      wardName: data.wardName || '',
      unitId: data.unitId || '',
      unitName: data.unitName || '',
      churchId: data.churchId || DEFAULT_CHURCH_ID,
    },
    { merge: true }
  );
}

export async function backfillFamilyDirectoryIndex(): Promise<number> {
  if (!auth.currentUser) {
    return 0;
  }

  try {
    const [familiesSnap, indexSnap] = await Promise.all([
      getDocs(collection(db, 'families')),
      getDocs(collection(db, 'familyDirectoryIndex')),
    ]);

    const existingIndexMap = new Map<string, Record<string, any>>();
    for (const indexDoc of indexSnap.docs) {
      existingIndexMap.set(indexDoc.id, indexDoc.data() || {});
    }

    let syncedCount = 0;

    for (const famDoc of familiesSnap.docs) {
      const fam = famDoc.data() || {};
      const familyName = String(fam.familyName || '').trim();
      const houseName = String(fam.houseName || '').trim();
      const wardId = String(fam.wardId || '');
      const wardName = String(fam.wardName || '');
      const unitId = String(fam.unitId || '');
      const unitName = String(fam.unitName || '');
      const churchId = String(fam.churchId || DEFAULT_CHURCH_ID);

      if (!familyName) {
        continue;
      }

      const existing = existingIndexMap.get(famDoc.id);
      const needsSync =
        !existing ||
        String(existing.familyName || '').trim() !== familyName ||
        String(existing.houseName || '').trim() !== houseName ||
        String(existing.wardId || '') !== wardId ||
        String(existing.wardName || '') !== wardName ||
        String(existing.unitId || '') !== unitId ||
        String(existing.unitName || '') !== unitName;

      if (needsSync) {
        await syncSingleFamilyToIndex(famDoc.id, {
          familyName,
          houseName,
          wardId,
          wardName,
          unitId,
          unitName,
          churchId,
        });
        syncedCount += 1;
      }
    }

    return syncedCount;
  } catch (error: any) {
    console.warn(
      'Error backfilling familyDirectoryIndex:',
      error?.code,
      error?.message || error
    );
    return 0;
  }
}
