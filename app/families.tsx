import { StyleSheet, Text, View, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useState, useEffect } from 'react';
import { collection, getDocs, orderBy, query, where } from 'firebase/firestore';
import { db } from '../firebaseConfig';

export default function FamiliesScreen() {
  const router = useRouter();
  const { unitId, unitName, wardName } = useLocalSearchParams();
  const [families, setFamilies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchFamilies();
  }, []);

  async function fetchFamilies() {
  try {
    const id = Array.isArray(unitId) ? unitId[0] : unitId;

    console.log('========== FAMILY SEARCH ==========');
    console.log('Unit ID received:', id);
    console.log('Unit ID type:', typeof id);
    console.log('Unit Name:', unitName);
    console.log('Ward Name:', wardName);

    const q = query(
      collection(db, 'families'),
      where('unitId', '==', id)
    );

    const snapshot = await getDocs(q);

    console.log('Families found:', snapshot.docs.length);

    snapshot.docs.forEach((doc) => {
      console.log('Family document:', doc.id);
      console.log('Family data:', doc.data());
    });

    const data = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    setFamilies(data);

  } catch (error) {
    console.log('FAMILY ERROR:', error);
  } finally {
    setLoading(false);
  }
}
  
  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{unitName}</Text>
        <Text style={styles.subtitle}>{wardName}</Text>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#1a4c8b" style={{ marginTop: 40 }} />
      ) : families.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>No families found</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {families.map((family) => (
            <TouchableOpacity
              key={family.id}
              style={styles.card}
              onPress={() => router.push(`/familydetail?familyId=${family.id}&familyName=${family.familyName}`)}
            >
              <View>
                <Text style={styles.familyName}>{family.familyName}</Text>
                <Text style={styles.members}>{family.memberCount} Members</Text>
              </View>
              <Text style={styles.arrow}>›</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#eef6ff',
  },
  header: {
    backgroundColor: '#1a4c8b',
    paddingBottom: 25,
    paddingHorizontal: 20,
  },
  title: {
    color: 'white',
    fontSize: 22,
    fontWeight: 'bold',
  },
  subtitle: {
    color: '#cce0ff',
    fontSize: 14,
    marginTop: 4,
  },
  list: {
    padding: 15,
    gap: 10,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    marginTop: 40,
  },
  emptyText: {
    fontSize: 16,
    color: '#888',
  },
  card: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  familyName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1a4c8b',
  },
  members: {
    fontSize: 13,
    color: '#888',
    marginTop: 2,
  },
  arrow: {
    fontSize: 24,
    color: '#1a4c8b',
  },
});