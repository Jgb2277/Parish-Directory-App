import { StyleSheet, Text, View, TouchableOpacity, ScrollView, FlatList, Image, Linking, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useState, useEffect } from 'react';
import { collection, getDocs, orderBy, query } from 'firebase/firestore';
import { db } from '../../firebaseConfig';
import { useIsAdmin } from '../../hooks/useIsAdmin';

interface ChurchOfficial {
  id: string;
  name: string;
  designation: string;
  phone: string;
  photoUrl: string;
  order: number;
}

export default function HomeScreen() {
  const router = useRouter();
  const { isAdmin } = useIsAdmin();
  const [officials, setOfficials] = useState<ChurchOfficial[]>([]);
  const [officialsLoading, setOfficialsLoading] = useState(true);

  useEffect(() => {
    fetchOfficials();
  }, []);

  async function fetchOfficials() {
    try {
      const q = query(
        collection(db, 'churchOfficials'),
        orderBy('order')
      );
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data()
      })) as ChurchOfficial[];
      setOfficials(data);
    } catch (error) {
      console.log('Error fetching officials:', error);
    } finally {
      setOfficialsLoading(false);
    }
  }

  function callPhone(phone: string) {
    Linking.openURL(`tel:${phone}`);
  }

  function renderOfficial({ item }: { item: ChurchOfficial }) {
    return (
      <View style={styles.officialCard}>
        {item.photoUrl ? (
          <Image source={{ uri: item.photoUrl }} style={styles.officialPhoto} />
        ) : (
          <View style={styles.officialAvatar}>
            <Text style={styles.officialAvatarText}>
              {item.name.charAt(0).toUpperCase()}
            </Text>
          </View>
        )}
        <Text style={styles.officialName} numberOfLines={2}>{item.name}</Text>
        <Text style={styles.officialDesignation} numberOfLines={1}>{item.designation}</Text>
        <TouchableOpacity
          style={styles.officialPhone}
          onPress={() => callPhone(item.phone)}
        >
          <Text style={styles.officialPhoneText}>📞 {item.phone}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>

      {/* Church Header */}
      <View style={styles.header}>
        <Text style={styles.churchName}>Marth Mariam Forane Church</Text>
        <Text style={styles.location}>Thuruthy</Text>
      </View>

      {/* Menu Buttons */}
      <View style={styles.menu}>

        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push('/directory')}
        >
          <Text style={styles.cardText}>📖 Parish Directory</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push('/masstimings')}
        >
          <Text style={styles.cardText}>⛪ Mass Timings</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push('/events')}
        >
          <Text style={styles.cardText}>📅 Events</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push('/announcements')}
        >
          <Text style={styles.cardText}>🔔 Announcements</Text>
        </TouchableOpacity>

        {/* Only show Admin Panel to admin */}
        {isAdmin && (
          <TouchableOpacity
            style={[styles.card, styles.adminCard]}
            onPress={() => router.push('/admin')}
          >
            <Text style={[styles.cardText, styles.adminText]}>⚙️ Admin Panel</Text>
          </TouchableOpacity>
        )}

      </View>

      {/* Church Officials Section */}
      <View style={styles.officialsSection}>
        <View style={styles.officialsSectionHeader}>
          <Text style={styles.officialsSectionTitle}>Church Officials</Text>
          {isAdmin && (
            <TouchableOpacity
              onPress={() => router.push('/adminscreens/manageofficials')}
            >
              <Text style={styles.editOfficialsBtn}>✏️ Edit</Text>
            </TouchableOpacity>
          )}
        </View>

        {officialsLoading ? (
          <ActivityIndicator color="#1a4c8b" style={{ marginTop: 10 }} />
        ) : officials.length === 0 ? (
          <Text style={styles.noOfficialsText}>No officials added yet</Text>
        ) : (
          <FlatList
            data={officials}
            renderItem={renderOfficial}
            keyExtractor={(item) => item.id}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.officialsList}
            scrollEnabled={true}
          />
        )}
      </View>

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
    paddingTop: 60,
    paddingBottom: 30,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  churchName: {
    color: 'white',
    fontSize: 22,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  location: {
    color: '#cce0ff',
    fontSize: 16,
    marginTop: 5,
  },
  menu: {
    padding: 20,
    gap: 15,
  },
  card: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 10,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 3,
  },
  cardText: {
    fontSize: 18,
    color: '#1a4c8b',
    fontWeight: '600',
  },
  adminCard: {
    backgroundColor: '#1a4c8b',
  },
  adminText: {
    color: 'white',
  },
  officialsSection: {
    marginHorizontal: 20,
    marginTop: 5,
    marginBottom: 30,
  },
  officialsSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  officialsSectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1a4c8b',
  },
  editOfficialsBtn: {
    fontSize: 14,
    color: '#1a4c8b',
    fontWeight: '600',
  },
  officialsList: {
    paddingRight: 10,
    gap: 12,
  },
  officialCard: {
    backgroundColor: 'white',
    borderRadius: 14,
    padding: 15,
    width: 150,
    alignItems: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  officialPhoto: {
    width: 70,
    height: 70,
    borderRadius: 35,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: '#1a4c8b',
  },
  officialAvatar: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#1a4c8b',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  officialAvatarText: {
    color: 'white',
    fontSize: 28,
    fontWeight: 'bold',
  },
  officialName: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#1a4c8b',
    textAlign: 'center',
    marginBottom: 4,
  },
  officialDesignation: {
    fontSize: 12,
    color: '#555',
    textAlign: 'center',
    marginBottom: 8,
  },
  officialPhone: {
    backgroundColor: '#eef3fb',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  officialPhoneText: {
    fontSize: 11,
    color: '#1a4c8b',
    fontWeight: '600',
  },
  noOfficialsText: {
    color: '#888',
    fontSize: 14,
  },
});