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
import { db } from '../../firebaseConfig';

export default function ManageDataScreen() {
  const router = useRouter();
  const [wards, setWards] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);
  const [families, setFamilies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('wards');

  useEffect(() => {
    fetchAll();
  }, []);

  async function fetchAll() {
    setLoading(true);
    try {
      const wardsSnap = await getDocs(collection(db, 'wards'));
      setWards(wardsSnap.docs.map(d => ({ id: d.id, ...d.data() })));

      const unitsSnap = await getDocs(collection(db, 'units'));
      setUnits(unitsSnap.docs.map(d => ({ id: d.id, ...d.data() })));

      const familiesSnap = await getDocs(collection(db, 'families'));
      setFamilies(familiesSnap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (error) {
      console.log('Error:', error);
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
        `${wardName} is currently being used by ${
          unitSnapshot.size
        } unit(s) and ${
          familySnapshot.size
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
        `${unitName} is currently being used by ${
          familySnapshot.size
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
              setFamilies(prev => prev.filter(f => f.id !== familyId));
              Alert.alert('Done', 'Family deleted');
            } catch (error) {
              Alert.alert('Error', 'Failed to delete family');
            }
          }
        }
      ]
    );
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
      ) : (
        <ScrollView style={styles.list}>

          {/* Wards Tab */}
          {activeTab === 'wards' && wards.map((ward) => (
            <View key={ward.id} style={styles.card}>
              <Text style={styles.itemName}>{ward.name}</Text>
              <TouchableOpacity
                style={styles.deleteBtn}
                onPress={() => deleteWard(ward.id, ward.name)}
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
        onPress={() => router.push(`/adminscreens/addmember?familyId=${family.id}&familyName=${family.familyName}`)}
      >
        <Text style={styles.addMemberText}>+ Add Member</Text>
      </TouchableOpacity>
    </View>
    <TouchableOpacity
      style={styles.deleteBtn}
      onPress={() => deleteFamily(family.id, family.familyName)}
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
    backgroundColor: '#eef6ff',
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: 'white',
    padding: 5,
    margin: 15,
    borderRadius: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  tab: {
    flex: 1,
    padding: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  activeTab: {
    backgroundColor: '#1a4c8b',
  },
  tabText: {
    fontSize: 14,
    color: '#888',
    fontWeight: '600',
  },
  activeTabText: {
    color: 'white',
  },
  list: {
    padding: 15,
  },
  card: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  itemName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a4c8b',
  },
  itemSub: {
    fontSize: 12,
    color: '#888',
    marginTop: 2,
  },
  deleteBtn: {
    backgroundColor: '#dc3545',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  deleteBtnText: {
    color: 'white',
    fontSize: 13,
    fontWeight: 'bold',
  },
  addMemberBtn: {
  marginTop: 8,
  backgroundColor: '#eef3fb',
  paddingHorizontal: 12,
  paddingVertical: 6,
  borderRadius: 6,
  alignSelf: 'flex-start',
},
addMemberText: {
  color: '#1a4c8b',
  fontSize: 13,
  fontWeight: '600',
},
});