import { StyleSheet, Text, View, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useState, useEffect } from 'react';
import { collection, getDocs, orderBy, query,where } from 'firebase/firestore';
import { db } from '../firebaseConfig';

export default function UnitsScreen() {
  const router = useRouter();
  const { wardId, wardName } = useLocalSearchParams();
  const [units, setUnits] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUnits();
  }, []);

 async function fetchUnits() {
    try {
      console.log('wardId received:', wardId);
      console.log('wardId type:', typeof wardId);
      
      const q = query(
        collection(db, 'units'),
        where('wardId', '==', wardId as string)
      );
      const snapshot = await getDocs(q);
      
      console.log('Total units found:', snapshot.docs.length);
      
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      
      setUnits(data);
    } catch (error) {
      console.log('Error:', error);
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{wardName}</Text>
        <Text style={styles.subtitle}>Select your Unit</Text>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#1a4c8b" style={{ marginTop: 40 }} />
      ) : units.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>No units found</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {units.map((unit) => (
            <TouchableOpacity
              key={unit.id}
              style={styles.card}
              onPress={() => router.push(`/families?unitId=${unit.id}&unitName=${unit.name}&wardId=${wardId}&wardName=${wardName}`)}
            >
              <View>
                <Text style={styles.unitName}>{unit.name}</Text>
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
    backgroundColor: '#f5f5f5',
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
  unitName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1a4c8b',
  },
  arrow: {
    fontSize: 24,
    color: '#1a4c8b',
  },
});