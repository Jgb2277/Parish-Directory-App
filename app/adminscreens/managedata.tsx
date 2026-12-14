import { useRouter } from 'expo-router';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  where
} from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { db } from '../../firebaseConfig';
import { backfillFamilyDirectoryIndex } from '../../utils/familyIndex';
import {
  buildUnitOrderMap,
  buildWardOrderMap,
  sortFamiliesByLocationThenAlpha,
  sortUnits,
  sortWards,
} from '../../utils/sort';

export default function ManageDataScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [wards, setWards] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);
  const [families, setFamilies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('wards');

  useEffect(() => {
    fetchAll();
  }, []);

  async function fetchAll() {
    setLoadError(null);
    setLoading(true);
    try {
      const wardsSnap = await getDocs(collection(db, 'wards'));
      const wardsRaw = wardsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      const wardsList = sortWards(wardsRaw);
      const wardOrderMap = buildWardOrderMap(wardsList);
      setWards(wardsList);

      const unitsSnap = await getDocs(collection(db, 'units'));
      const unitsRaw = unitsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      const unitsList = sortUnits(unitsRaw, wardOrderMap);
      const unitOrderMap = buildUnitOrderMap(unitsList);
      setUnits(unitsList);

      const familiesSnap = await getDocs(collection(db, 'families'));
      const familiesRaw = familiesSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      setFamilies(sortFamiliesByLocationThenAlpha(familiesRaw, wardOrderMap, unitOrderMap));
      void backfillFamilyDirectoryIndex();
    } catch (error: any) {
      console.error('Error loading directory data:', error?.code, error?.message, error);
      setLoadError(error?.message || 'Failed to load directory data.');
    } finally {
      setLoading(false);
    }
  }

  async function deleteWard(wardId: string, wardName: string) {
    try {
      // Check whether any units belong to this ward
      const unitQuery = query(
        collection(db, 'units'),
        where('wardId', '==', wardId)
      );

      const unitSnapshot = await getDocs(unitQuery);

      // Check whether any families belong to this ward
      const familyQuery = query(
        collection(db, 'families'),
        where('wardId', '==', wardId)
      );

      const familySnapshot = await getDocs(familyQuery);

      console.log('========== WARD DELETE CHECK ==========');
      console.log('Ward ID:', wardId);
      console.log('Ward Name:', wardName);
      console.log('Units found:', unitSnapshot.size);
      console.log('Families found:', familySnapshot.size);

      unitSnapshot.forEach(doc => {
        console.log('UNIT:', doc.id, doc.data());
      });

      familySnapshot.forEach(doc => {
        console.log('FAMILY:', doc.id, doc.data());
      });

      if (!unitSnapshot.empty || !familySnapshot.empty) {
        Alert.alert(
          'Cannot Delete Ward',
          `${wardName} is currently being used by ${unitSnapshot.size
          } unit(s) and ${familySnapshot.size
          } family/families.\n\nRemove or move them first.`
        );

        return;
      }

      Alert.alert(
        'Delete Ward',
        `Are you sure you want to delete ${wardName}?`,
        [
          {
            text: 'Cancel',
            style: 'cancel',
          },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: async () => {
              try {
                await deleteDoc(
                  doc(db, 'wards', wardId)
                );

                setWards(prev =>
                  prev.filter(w => w.id !== wardId)
                );

                Alert.alert(
                  'Done',
                  `${wardName} deleted successfully.`
                );

              } catch (error) {
                console.log(
                  '❌ DELETE WARD ERROR:',
                  error
                );

                Alert.alert(
                  'Error',
                  'Failed to delete ward.'
                );
              }
            },
          },
        ]
      );

    } catch (error) {
      console.log(
        '❌ CHECK WARD ERROR:',
        error
      );

      Alert.alert(
        'Error',
        'Failed to check whether this ward is being used.'
      );
    }
  }

  async function deleteUnit(unitId: string, unitName: string) {
    try {
      // Check whether any families belong to this unit
      const familyQuery = query(
        collection(db, 'families'),
        where('unitId', '==', unitId)
      );

      const familySnapshot = await getDocs(familyQuery);

      // Prevent deletion if families are using this unit
      if (!familySnapshot.empty) {
        Alert.alert(
          'Cannot Delete Unit',
          `${unitName} is currently being used by ${familySnapshot.size
          } family/families.\n\nRemove or move them first.`
        );

        return;
      }

      // Unit is unused, so allow deletion
      Alert.alert(
        'Delete Unit',
        `Are you sure you want to delete ${unitName}?`,
        [
          {
            text: 'Cancel',
            style: 'cancel',
          },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: async () => {
              try {
                await deleteDoc(
                  doc(db, 'units', unitId)
                );

                setUnits(prev =>
                  prev.filter(u => u.id !== unitId)
                );

                Alert.alert(
                  'Done',
                  `${unitName} deleted successfully.`
                );

              } catch (error) {
                console.log(
                  '❌ DELETE UNIT ERROR:',
                  error
                );

                Alert.alert(
                  'Error',
                  'Failed to delete unit.'
                );
              }
            },
          },
        ]
      );

    } catch (error) {
      console.log(
        '❌ CHECK UNIT ERROR:',
        error
      );

      Alert.alert(
        'Error',
        'Failed to check whether this unit is being used.'
      );
    }
  }
  async function deleteFamily(familyId: string, familyName: string) {
    try {
      const memberQuery = query(
        collection(db, 'members'),
        where('familyId', '==', familyId)
      );
      const memberSnapshot = await getDocs(memberQuery);

      if (!memberSnapshot.empty) {
        Alert.alert(
          'Cannot Delete Family',
          `${familyName} currently has ${memberSnapshot.size} registered member(s).\n\nPlease remove all members from this family before deleting.`
        );
        return;
      }

      Alert.alert(
        'Delete Family',
        `Are you sure you want to delete ${familyName}?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: async () => {
              try {
                await deleteDoc(doc(db, 'families', familyId));
                try {
                  await deleteDoc(doc(db, 'familyDirectoryIndex', familyId));
                } catch (idxErr) {
                  console.warn('familyDirectoryIndex delete skipped:', idxErr);
                }
                setFamilies(prev => prev.filter(f => f.id !== familyId));
                Alert.alert('Done', 'Family deleted successfully.');
              } catch (error) {
                Alert.alert('Error', 'Failed to delete family');
              }
            }
          }
        ]
      );
    } catch (error) {
      console.log('Error checking family members:', error);
      Alert.alert('Error', 'Failed to verify family data before deletion.');
    }
  }

  return (
    <View style={styles.container}>

      {/* Tabs */}
      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'wards' && styles.activeTab]}
          onPress={() => setActiveTab('wards')}
        >
          <Text style={[styles.tabText, activeTab === 'wards' && styles.activeTabText]}>
            Wards
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'units' && styles.activeTab]}
          onPress={() => setActiveTab('units')}
        >
          <Text style={[styles.tabText, activeTab === 'units' && styles.activeTabText]}>
            Units
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'families' && styles.activeTab]}
          onPress={() => setActiveTab('families')}
        >
          <Text style={[styles.tabText, activeTab === 'families' && styles.activeTabText]}>
            Families
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#1a4c8b" style={{ marginTop: 40 }} />
      ) : loadError ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>⚠️ {loadError}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={fetchAll}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          style={styles.list}
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 24 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >

          {/* Wards Tab */}
          {activeTab === 'wards' && wards.map((ward) => (
            <View key={ward.id} style={styles.card}>
              <Text style={styles.itemName}>{ward.name}</Text>
              <TouchableOpacity
                style={styles.deleteBtn}
                onPress={() => deleteWard(ward.id, ward.name)}
                activeOpacity={0.75}
              >
                <Text style={styles.deleteBtnText}>Delete</Text>
              </TouchableOpacity>
            </View>
          ))}

          {/* Units Tab */}
          {activeTab === 'units' && units.map((unit) => (
            <View key={unit.id} style={styles.card}>
              <View>
                <Text style={styles.itemName}>{unit.name}</Text>
                <Text style={styles.itemSub}>{unit.wardName || unit.wardId}</Text>
              </View>
              <TouchableOpacity
                style={styles.deleteBtn}
                onPress={() => deleteUnit(unit.id, unit.name)}
                activeOpacity={0.75}
              >
                <Text style={styles.deleteBtnText}>Delete</Text>
              </TouchableOpacity>
            </View>
          ))}

          {/* Families Tab */}
          {activeTab === 'families' && families.map((family) => (
            <View key={family.id} style={styles.card}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemName}>{family.familyName}</Text>
                <Text style={styles.itemSub}>{family.houseName}</Text>
                <Text style={styles.itemSub}>{family.wardName || family.wardId} — {family.unitName || family.unitId}</Text>
                <TouchableOpacity
                  style={styles.addMemberBtn}
                  onPress={() =>
                    router.push({
                      pathname: '/adminscreens/addmember',
                      params: {
                        familyId: family.id,
                        familyName: family.familyName,
                      },
                    })
                  }
                  activeOpacity={0.75}
                >
                  <Text style={styles.addMemberText}>+ Add Member</Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity
                style={styles.deleteBtn}
                onPress={() => deleteFamily(family.id, family.familyName)}
                activeOpacity={0.75}
              >
                <Text style={styles.deleteBtnText}>Delete</Text>
              </TouchableOpacity>
            </View>
          ))}

        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#090e1a',
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: '#101a2e',
    padding: 5,
    margin: 15,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1c2d4c',
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  activeTab: {
    backgroundColor: '#2b6cb0',
  },
  tabText: {
    fontSize: 14,
    color: '#94a7c6',
    fontWeight: '600',
  },
  activeTabText: {
    color: 'white',
    fontWeight: '700',
  },
  list: {
    padding: 15,
  },
  card: {
    backgroundColor: '#101a2e',
    padding: 16,
    borderRadius: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#1c2d4c',
  },
  itemName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f0f4fc',
  },
  itemSub: {
    fontSize: 13,
    color: '#94a7c6',
    marginTop: 3,
  },
  deleteBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
    borderWidth: 1,
    borderColor: '#ef4444',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  deleteBtnText: {
    color: '#ef4444',
    fontSize: 13,
    fontWeight: 'bold',
  },
  addMemberBtn: {
    marginTop: 8,
    backgroundColor: '#16233d',
    borderWidth: 1,
    borderColor: '#2b6cb0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  addMemberText: {
    color: '#93c5fd',
    fontSize: 13,
    fontWeight: '600',
  },
  errorBox: {
    margin: 16,
    padding: 16,
    borderRadius: 12,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: '#ef4444',
    alignItems: 'center',
    gap: 10,
  },
  errorText: {
    color: '#fca5a5',
    fontSize: 14,
    textAlign: 'center',
  },
  retryBtn: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryBtnText: {
    color: 'white',
    fontWeight: '700',
    fontSize: 13,
  },
});