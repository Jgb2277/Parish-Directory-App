import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { collection, getDocs, orderBy, query } from 'firebase/firestore';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GroupedCard, ListRow } from '@/components/ui/GroupedCard';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { StateMessage } from '@/components/ui/StateMessage';
import { Theme } from '@/constants/theme';
import { db } from '../../firebaseConfig';
import { normalizeSearchText, searchParishDirectory } from '../../utils/search';
import { sortFamiliesAlphabetical, sortMembers } from '../../utils/sort';

export default function ExploreScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [families, setFamilies] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [queryText, setQueryText] = useState('');
  const [focused, setFocused] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    fetchFamilies();
  }, []);

  async function fetchFamilies() {
    setLoadError(null);
    setLoading(true);
    try {
      const q = query(collection(db, 'families'), orderBy('familyName'));
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      setFamilies(sortFamiliesAlphabetical(data));

      const memberSnapshot = await getDocs(collection(db, 'members'));
      const memberData = memberSnapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      setMembers(sortMembers(memberData));
    } catch (error: any) {
      console.warn('Error fetching families:', error?.code, error?.message, error);
      setLoadError(error?.message || 'Failed to load parish directory for search.');
    } finally {
      setLoading(false);
    }
  }

  const familiesById = useMemo(() => {
    const map: Record<string, any> = {};
    for (const fam of families) {
      map[fam.id] = fam;
    }
    return map;
  }, [families]);

  const search = normalizeSearchText(queryText);

  const { families: matchingFamilies, members: matchingMembers } = useMemo(
    () => searchParishDirectory(queryText, families, members),
    [queryText, families, members]
  );

  return (
    <View style={styles.container}>
      {/* Lightweight Editorial Top Header */}
      <View
        style={[
          styles.topHeader,
          { paddingTop: Math.max(insets.top, Theme.spacing.md) + Theme.spacing.sm },
        ]}
      >
        <Text style={styles.topEyebrow}>PARISH DIRECTORY</Text>
        <Text style={styles.topTitle}>Search</Text>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <View style={[styles.searchBox, focused && styles.searchBoxFocused]}>
          <Ionicons
            name="search-outline"
            size={19}
            color={focused ? Theme.colors.accent : Theme.colors.textSecondary}
          />
          <TextInput
            style={styles.searchInput}
            placeholder="Search family, house, or member name..."
            placeholderTextColor={Theme.colors.textMuted}
            value={queryText}
            onChangeText={setQueryText}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            autoCorrect={false}
            returnKeyType="search"
          />
          {queryText.length > 0 ? (
            <Pressable
              onPress={() => setQueryText('')}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              style={styles.clearBtn}
            >
              <Ionicons name="close-circle" size={19} color={Theme.colors.textSecondary} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Results */}
      <ScrollView
        style={styles.resultsScroll}
        contentContainerStyle={[
          styles.resultsContent,
          { paddingBottom: Math.max(insets.bottom, Theme.spacing.lg) + 20 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {loading ? (
          <View style={styles.centerLoader}>
            <ActivityIndicator size="large" color={Theme.colors.accent} />
          </View>
        ) : loadError ? (
          <StateMessage
            tone="error"
            icon="alert-circle-outline"
            title="Unable to Load Directory"
            message={loadError}
            actionLabel="Retry"
            onAction={fetchFamilies}
          />
        ) : !search ? (
          <StateMessage
            icon="search-outline"
            title="Search the Parish Directory"
            message="Enter a family name, house name, or parishioner name to find details quickly."
          />
        ) : matchingFamilies.length === 0 && matchingMembers.length === 0 ? (
          <StateMessage
            icon="people-outline"
            title="No Matches Found"
            message={`No families or members matched "${queryText.trim()}".`}
          />
        ) : (
          <View style={styles.groupsStack}>
            {matchingFamilies.length > 0 ? (
              <View>
                <SectionHeader title="Families" count={matchingFamilies.length} />
                <GroupedCard>
                  {matchingFamilies.map((item, index) => {
                    const initial = item.familyName
                      ? String(item.familyName).trim().charAt(0).toUpperCase()
                      : 'F';
                    const house = String(item.houseName ?? '').trim();
                    const familyTitle = String(item.familyName ?? '').trim();
                    const showHouse =
                      house.length > 0 && house.toLowerCase() !== familyTitle.toLowerCase();
                    const subtitleParts = [
                      showHouse ? house : '',
                      item.wardName,
                      item.unitName,
                    ]
                      .map((part) => String(part ?? '').trim())
                      .filter(Boolean);
                    const subtitle =
                      subtitleParts.length > 0
                        ? subtitleParts.join(' · ')
                        : 'Parish Family';

                    return (
                      <ListRow
                        key={item.id}
                        title={item.familyName}
                        subtitle={subtitle}
                        showChevron
                        isLast={index === matchingFamilies.length - 1}
                        leading={
                          item.photoUrl ? (
                            <Image
                              source={{ uri: item.photoUrl }}
                              style={styles.avatarImage}
                            />
                          ) : (
                            <View style={styles.avatarFallback}>
                              <Text style={styles.avatarInitial}>{initial}</Text>
                            </View>
                          )
                        }
                        onPress={() =>
                          router.push({
                            pathname: '/familydetail',
                            params: { familyId: item.id, familyName: item.familyName },
                          })
                        }
                      />
                    );
                  })}
                </GroupedCard>
              </View>
            ) : null}

            {matchingMembers.length > 0 ? (
              <View>
                <SectionHeader title="Members" count={matchingMembers.length} />
                <GroupedCard>
                  {matchingMembers.map((member, index) => {
                    const memberName = member.fullName || member.name || 'Unnamed Member';
                    const initial = memberName.charAt(0).toUpperCase();
                    const parentFamily = familiesById[member.familyId ?? ''];
                    const familyLabel =
                      String(parentFamily?.familyName ?? '').trim() || 'Parish Family';
                    const rawRelation = String(
                      member.relation ?? member.relationship ?? member.role ?? ''
                    ).trim();
                    const relationLabel =
                      rawRelation && !/^other$/i.test(rawRelation) ? rawRelation : '';
                    const subtitle = relationLabel
                      ? `${familyLabel} · ${relationLabel}`
                      : familyLabel;

                    return (
                      <ListRow
                        key={member.id}
                        title={memberName}
                        subtitle={subtitle}
                        showChevron={Boolean(member.familyId)}
                        isLast={index === matchingMembers.length - 1}
                        leading={
                          member.profilePhoto ? (
                            <Image
                              source={{ uri: member.profilePhoto }}
                              style={styles.avatarImage}
                            />
                          ) : (
                            <View style={styles.avatarFallback}>
                              <Text style={styles.avatarInitial}>{initial}</Text>
                            </View>
                          )
                        }
                        onPress={
                          member.familyId
                            ? () =>
                                router.push({
                                  pathname: '/familydetail',
                                  params: {
                                    familyId: member.familyId,
                                    familyName: parentFamily?.familyName || memberName,
                                  },
                                })
                            : undefined
                        }
                      />
                    );
                  })}
                </GroupedCard>
              </View>
            ) : null}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Theme.colors.bg,
  },
  topHeader: {
    paddingHorizontal: Theme.spacing.lg,
    paddingBottom: Theme.spacing.md,
  },
  topEyebrow: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.2,
    color: Theme.colors.accent,
    marginBottom: 3,
  },
  topTitle: {
    ...Theme.typography.screenTitle,
    color: Theme.colors.textPrimary,
  },
  searchContainer: {
    paddingHorizontal: Theme.spacing.lg,
    paddingBottom: Theme.spacing.md,
  },
  searchBox: {
    height: 48,
    backgroundColor: Theme.colors.surface,
    borderRadius: Theme.radius.md,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: Theme.spacing.md,
    paddingRight: Theme.spacing.xs,
    gap: Theme.spacing.sm,
  },
  searchBoxFocused: {
    borderColor: Theme.colors.borderStrong,
    backgroundColor: Theme.colors.surfaceElevated,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    fontSize: 15,
    color: Theme.colors.textPrimary,
  },
  clearBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultsScroll: {
    flex: 1,
  },
  resultsContent: {
    paddingHorizontal: Theme.spacing.lg,
    paddingTop: Theme.spacing.xs,
  },
  centerLoader: {
    paddingVertical: Theme.spacing.xxl,
    alignItems: 'center',
  },
  groupsStack: {
    gap: Theme.spacing.xl,
  },
  avatarImage: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: Theme.colors.borderStrong,
  },
  avatarFallback: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 16,
    fontWeight: '600',
    color: Theme.colors.accent,
  },
});
