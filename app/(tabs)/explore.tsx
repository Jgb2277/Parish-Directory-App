import { useRouter } from 'expo-router';
import { collection, getDocs, orderBy, query } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, ImageBackground, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DarkThemeColors } from '../../constants/theme';
import { db } from '../../firebaseConfig';
import { sortFamiliesAlphabetical, sortMembers } from '../../utils/sort';

export default function ExploreScreen() {

  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [families, setFamilies] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [queryText, setQueryText] = useState('');
  const [loading, setLoading] = useState(true);
  const [imgLoading, setImgLoading] = useState(true);

    useEffect(() => {
    fetchFamilies();
  }, []);

  async function fetchFamilies() {
    try {
      const q = query(
        collection(db, 'families'),
        orderBy('familyName')
      );

       const snapshot = await getDocs(q);

      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      }));

      setFamilies(sortFamiliesAlphabetical(data));

         const memberSnapshot = await getDocs(
      collection(db, 'members')
         );

         const memberData = memberSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
    }));

    setMembers(sortMembers(memberData));

    } catch (error) {
      console.log('Error fetching families:', error);
    } finally {
      setLoading(false);
    }
  }
const filteredFamilies = families
  .map((family) => {
    const search = queryText.toLowerCase().trim();

    if (!search) return null;

    const familyMatches = family.familyName
      ?.toLowerCase()
      .startsWith(search);

    const matchingMembers = members.filter((member) => {
      return (
        member.familyId === family.id &&
        member.fullName?.toLowerCase().startsWith(search)
      );
    });

    console.log(
      'Family:',
      family.familyName,
      'ID:',
      family.id,
      'Matching members:',
      matchingMembers.map((m) => m.fullName)
    );

    if (!familyMatches && matchingMembers.length === 0) {
      return null;
    }

    return {
      ...family,
      matchingMembers: matchingMembers,
    };
  })
  .filter((family) => family !== null);

  return (
    <View style={styles.container}>

        {/* Header */}
        <ImageBackground
          source={require('../../assets/images/header.png')}
          style={[styles.header, { paddingTop: insets.top + 16 }]}
          imageStyle={styles.headerImage}
          onLoadStart={() => setImgLoading(true)}
          onLoadEnd={() => setImgLoading(false)}
        >
          <View style={styles.headerOverlay} />
          
          {imgLoading && (
            <ActivityIndicator color="#ffffff" style={StyleSheet.absoluteFill as any} />
          )}

          <Text style={styles.title}>🔍 Search</Text>

          <Text style={styles.subtitle}>Search by family or member name</Text>
        </ImageBackground>

        {/* Search Box */}
        <View style={styles.searchContainer}>
          <TextInput
            style={styles.searchInput}
            placeholder="Search family or member name..."
            placeholderTextColor="#aaa"
            value={queryText}
            onChangeText={setQueryText}
            autoCorrect={false}
          />
        </View>

        {/* Results */}
          {loading ? (

      <ActivityIndicator
        size="large"
        color={DarkThemeColors.primaryLight}
        style={{ marginTop: 40 }}
      />

    ) : queryText.length === 0 ? (

      <View style={styles.emptyState}>
        <Text style={styles.emptyText}>
          Start typing to search families
        </Text>
      </View>

    ) : filteredFamilies.length === 0 ? (

      <View style={styles.emptyState}>
        <Text style={styles.emptyText}>
          No results found
        </Text>
      </View>

    ) : (
          <FlatList
  data={filteredFamilies}
  keyExtractor={(item) => item.id}
  contentContainerStyle={styles.list}
  keyboardShouldPersistTaps="handled"
  renderItem={({ item }) => {
    console.log(
      'DISPLAYING:',
      item.familyName,
      item.matchingMembers
    );

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() =>
          router.push({
            pathname: '/familydetail',
            params: { familyId: item.id, familyName: item.familyName },
          })
        }
      >
        <View style={{ flex: 1 }}>

          <Text style={styles.familyName}>
            {item.familyName}
          </Text>

          {item.matchingMembers &&
            item.matchingMembers.map((member: any) => (
              <Text
                key={member.id}
                style={styles.memberName}
              >
                👤 {member.fullName}
              </Text>
            ))}

        </View>

        <Text style={styles.arrow}>›</Text>
      </TouchableOpacity>
    );
  }}
/>
        )}

      </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: DarkThemeColors.background,
  },
  header: {
    backgroundColor: '#0a1628',
    paddingBottom: 30,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'flex-end',
    minHeight: 220,
    overflow: 'hidden',
    borderBottomWidth: 1,
    borderBottomColor: DarkThemeColors.surfaceBorder,
  },
  headerImage: {
    resizeMode: 'cover',
    transform: [{ scale: 1.05 }],
  },
  headerOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(5, 10, 20, 0.55)',
  },
  title: {
    color: DarkThemeColors.textWhite,
    fontSize: 22,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  subtitle: {
    color: '#93c5fd',
    fontSize: 13,
    marginTop: 4,
    textAlign: 'center',
  },
  searchContainer: {
    padding: 15,
  },
  searchInput: {
    backgroundColor: DarkThemeColors.surface,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
    color: DarkThemeColors.textPrimary,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 60,
  },
  emptyText: {
    fontSize: 16,
    color: DarkThemeColors.textMuted,
  },
  list: {
    padding: 15,
    gap: 10,
  },
  card: {
    backgroundColor: DarkThemeColors.surface,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  familyName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: DarkThemeColors.textPrimary,
  },
  memberName: {
    fontSize: 14,
    color: DarkThemeColors.textSecondary,
    marginTop: 6,
  },
  arrow: {
    fontSize: 24,
    color: DarkThemeColors.textMuted,
  },
});