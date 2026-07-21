import { StyleSheet, Text, View, TextInput, FlatList, TouchableOpacity, Keyboard, TouchableWithoutFeedback } from 'react-native';
import { useState } from 'react';
import { useRouter } from 'expo-router';

const ALL_FAMILIES = [
  { id: '1', familyName: 'Mathew Family', houseName: 'Pulickal House', head: 'John Mathew', ward: 'Ward 1', unit: 'Unit 1' },
  { id: '2', familyName: 'Thomas Family', houseName: 'Cheeran House', head: 'George Thomas', ward: 'Ward 1', unit: 'Unit 1' },
  { id: '3', familyName: 'Joseph Family', houseName: 'Karickam House', head: 'Biju Joseph', ward: 'Ward 1', unit: 'Unit 1' },
  { id: '4', familyName: 'Varghese Family', houseName: 'Palathinkal House', head: 'Saji Varghese', ward: 'Ward 1', unit: 'Unit 2' },
  { id: '5', familyName: 'Kurian Family', houseName: 'Mukalel House', head: 'Raju Kurian', ward: 'Ward 2', unit: 'Unit 6' },
  { id: '6', familyName: 'Abraham Family', houseName: 'Kottarathil House', head: 'Shijo Abraham', ward: 'Ward 2', unit: 'Unit 6' },
  { id: '7', familyName: 'George Family', houseName: 'Thottathil House', head: 'Boby George', ward: 'Ward 3', unit: 'Unit 10' },
  { id: '8', familyName: 'Chacko Family', houseName: 'Puthenpurackal House', head: 'Tijo Chacko', ward: 'Ward 3', unit: 'Unit 11' },
];

export default function ExploreScreen() {
  const [query, setQuery] = useState('');
  const router = useRouter();

  const filtered = ALL_FAMILIES.filter((family) => {
    const q = query.toLowerCase();
    return (
      family.familyName.toLowerCase().includes(q) ||
      family.houseName.toLowerCase().includes(q) ||
      family.head.toLowerCase().includes(q)
    );
  });

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <View style={styles.container}>

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>🔍 Search</Text>
          <Text style={styles.subtitle}>Search by family, house or member name</Text>
        </View>

        {/* Search Box */}
        <View style={styles.searchContainer}>
          <TextInput
            style={styles.searchInput}
            placeholder="Type family name, house name..."
            placeholderTextColor="#aaa"
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
          />
        </View>

        {/* Results */}
        {query.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>Start typing to search families</Text>
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>No results found</Text>
          </View>
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.list}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.card}
                onPress={() => router.push(`/familydetail?familyId=${item.id}&familyName=${item.familyName}`)}
              >
                <View>
                  <Text style={styles.familyName}>{item.familyName}</Text>
                  <Text style={styles.houseName}>{item.houseName}</Text>
                  <Text style={styles.meta}>Head: {item.head}</Text>
                  <Text style={styles.meta}>{item.ward} — {item.unit}</Text>
                </View>
                <Text style={styles.arrow}>›</Text>
              </TouchableOpacity>
            )}
          />
        )}

      </View>
    </TouchableWithoutFeedback>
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
    fontSize: 13,
    marginTop: 4,
  },
  searchContainer: {
    padding: 15,
  },
  searchInput: {
    backgroundColor: 'white',
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 4,
    color: '#333',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#888',
  },
  list: {
    padding: 15,
    gap: 10,
  },
  card: {
    backgroundColor: 'white',
    padding: 16,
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
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1a4c8b',
  },
  houseName: {
    fontSize: 14,
    color: '#555',
    marginTop: 2,
  },
  meta: {
    fontSize: 12,
    color: '#888',
    marginTop: 2,
  },
  arrow: {
    fontSize: 24,
    color: '#1a4c8b',
  },
});