import { useRouter } from 'expo-router';
import { collection, getDocs, orderBy, query } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ImageBackground, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { db } from '../firebaseConfig';

export default function DirectoryScreen() {
  const router = useRouter();
  const [wards, setWards] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchWards();
  }, []);

  async function fetchWards() {
    try {
      const q = query(collection(db, 'wards'), orderBy('order'));
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setWards(data);
    } catch (error) {
      console.log('Error fetching wards:', error);
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView style={styles.container}>
      <ImageBackground
        source={require('../assets/images/header.png')}
        style={styles.header}
        imageStyle={styles.headerImage}
      >
        <View style={styles.headerOverlay} />
        <Text style={styles.title}>Parish Directory</Text>
        <Text style={styles.subtitle}>Select your Ward</Text>
      </ImageBackground>

      {loading ? (
        <ActivityIndicator size="large" color="#1a4c8b" style={{ marginTop: 40 }} />
      ) : (
        <View style={styles.list}>
          {wards.map((ward) => (
            <TouchableOpacity
              key={ward.id}
              style={styles.card}
              onPress={() => router.push(`/units?wardId=${ward.id}&wardName=${ward.name}`)}
            >
              <View>
                <Text style={styles.wardName}>{ward.name}</Text>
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
    paddingTop: 60,
    paddingBottom: 25,
    paddingHorizontal: 20,
    justifyContent: 'center',
    overflow: 'hidden',
    minHeight: 180,
  },
  headerImage: {
    resizeMode: 'cover',
    transform: [{ scale: 1.05 }],
  },
  headerOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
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
  wardName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1a4c8b',
  },
  arrow: {
    fontSize: 24,
    color: '#1a4c8b',
  },
});