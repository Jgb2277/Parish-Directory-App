import { Stack, useRouter } from 'expo-router';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  where,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '../../components/ui/AppButton';
import { GroupedCard, ListRow } from '../../components/ui/GroupedCard';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { StateMessage } from '../../components/ui/StateMessage';
import { Theme } from '../../constants/theme';
import { db } from '../../firebaseConfig';
import { backfillFamilyDirectoryIndex } from '../../utils/familyIndex';
import {
  buildUnitOrderMap,
  buildWardOrderMap,
  extractOrderNumber,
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
  const [activeTab, setActiveTab] = useState<'wards' | 'units' | 'families'>('wards');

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
      const unitQuery = query(collection(db, 'units'), where('wardId', '==', wardId));
      const unitSnapshot = await getDocs(unitQuery);

      const familyQuery = query(collection(db, 'families'), where('wardId', '==', wardId));
      const familySnapshot = await getDocs(familyQuery);

      if (!unitSnapshot.empty || !familySnapshot.empty) {
        Alert.alert(
          'Cannot Delete Ward',
          `${wardName} is currently being used by ${unitSnapshot.size} unit(s) and ${familySnapshot.size} family/families.\n\nRemove or move them first.`
        );
        return;
      }

      Alert.alert(
        'Delete Ward',
        `Are you sure you want to delete ${wardName}?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: async () => {
              try {
                await deleteDoc(doc(db, 'wards', wardId));
                setWards(prev => prev.filter(w => w.id !== wardId));
                Alert.alert('Done', `${wardName} deleted successfully.`);
              } catch (error) {
                console.log('DELETE WARD ERROR:', error);
                Alert.alert('Error', 'Failed to delete ward.');
              }
            },
          },
        ]
      );
    } catch (error) {
      console.log('CHECK WARD ERROR:', error);
      Alert.alert('Error', 'Failed to check whether this ward is being used.');
    }
  }

  async function deleteUnit(unitId: string, unitName: string) {
    try {
      const familyQuery = query(collection(db, 'families'), where('unitId', '==', unitId));
      const familySnapshot = await getDocs(familyQuery);

      if (!familySnapshot.empty) {
        Alert.alert(
          'Cannot Delete Unit',
          `${unitName} is currently being used by ${familySnapshot.size} family/families.\n\nRemove or move them first.`
        );
        return;
      }

      Alert.alert(
        'Delete Unit',
        `Are you sure you want to delete ${unitName}?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: async () => {
              try {
                await deleteDoc(doc(db, 'units', unitId));
                setUnits(prev => prev.filter(u => u.id !== unitId));
                Alert.alert('Done', `${unitName} deleted successfully.`);
              } catch (error) {
                console.log('DELETE UNIT ERROR:', error);
                Alert.alert('Error', 'Failed to delete unit.');
              }
            },
          },
        ]
      );
    } catch (error) {
      console.log('CHECK UNIT ERROR:', error);
      Alert.alert('Error', 'Failed to check whether this unit is being used.');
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
          'Delete Family & Members?',
          `${familyName} currently has ${memberSnapshot.size} registered member(s). Deleting this family will permanently remove the family and all ${memberSnapshot.size} member record(s).`,
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Delete All',
              style: 'destructive',
              onPress: async () => {
                try {
                  await Promise.all(memberSnapshot.docs.map((m) => deleteDoc(m.ref)));
                  await deleteDoc(doc(db, 'families', familyId));
                  try {
                    await deleteDoc(doc(db, 'familyDirectoryIndex', familyId));
                  } catch (idxErr) {
                    console.warn('familyDirectoryIndex delete skipped:', idxErr);
                  }
                  setFamilies(prev => prev.filter(f => f.id !== familyId));
                  Alert.alert(
                    'Done',
                    `${familyName} and all ${memberSnapshot.size} member(s) deleted.`
                  );
                } catch (err: any) {
                  console.warn('Error cascade-deleting family:', err?.code, err?.message, err);
                  Alert.alert('Error', err?.message || 'Failed to delete family and members');
                }
              },
            },
          ]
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
              } catch {
                Alert.alert('Error', 'Failed to delete family');
              }
            },
          },
        ]
      );
    } catch (error) {
      console.log('Error checking family members:', error);
      Alert.alert('Error', 'Failed to verify family data before deletion.');
    }
  }

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader
        title="Manage Directory Data"
        subtitle="Wards, units & families"
        showBack
      />

      {/* Segmented Tabs */}
      <View style={styles.tabsWrap}>
        <View style={styles.tabsBar}>
          {(['wards', 'units', 'families'] as const).map((tab) => {
            const active = activeTab === tab;
            const label =
              tab === 'wards'
                ? `Wards (${wards.length})`
                : tab === 'units'
                ? `Units (${units.length})`
                : `Families (${families.length})`;

            return (
              <Pressable
                key={tab}
                onPress={() => setActiveTab(tab)}
                style={({ pressed }) => [
                  styles.tabPill,
                  active && styles.tabPillActive,
                  pressed && styles.pressedOpacity,
                ]}
              >
                <Text
                  style={[
                    styles.tabLabel,
                    active && styles.tabLabelActive,
                  ]}
                  numberOfLines={1}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {loading ? (
        <View style={styles.centerLoader}>
          <ActivityIndicator size="large" color={Theme.colors.accent} />
        </View>
      ) : (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, 20) + 28 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {loadError ? (
            <StateMessage
              icon="alert-circle-outline"
              tone="error"
              title="Couldn't load directory data"
              message={loadError}
              actionLabel="Retry"
              onAction={fetchAll}
            />
          ) : activeTab === 'wards' ? (
            wards.length === 0 ? (
              <StateMessage
                icon="map-outline"
                tone="neutral"
                title="No wards added"
                message="Wards created in the parish directory will appear here."
              />
            ) : (
              <>
                <SectionHeader title="Parish Wards" count={wards.length} />
                <GroupedCard>
                  {wards.map((ward, idx) => {
                    const orderNum = extractOrderNumber(ward.order, ward.name);
                    return (
                      <ListRow
                        key={ward.id}
                        title={ward.name}
                        leading={
                          <View style={styles.numberBadge}>
                            <Text style={styles.numberBadgeText}>
                              {Number.isFinite(orderNum) ? orderNum : 'W'}
                            </Text>
                          </View>
                        }
                        trailing={
                          <AppButton
                            label="Delete"
                            variant="danger"
                            size="sm"
                            onPress={() => deleteWard(ward.id, ward.name)}
                          />
                        }
                        isLast={idx === wards.length - 1}
                      />
                    );
                  })}
                </GroupedCard>
              </>
            )
          ) : activeTab === 'units' ? (
            units.length === 0 ? (
              <StateMessage
                icon="layers-outline"
                tone="neutral"
                title="No units added"
                message="Units created under wards will appear here."
              />
            ) : (
              <>
                <SectionHeader title="Parish Units" count={units.length} />
                <GroupedCard>
                  {units.map((unit, idx) => (
                    <ListRow
                      key={unit.id}
                      title={unit.name}
                      subtitle={unit.wardName || unit.wardId}
                      icon="layers-outline"
                      iconColor={Theme.colors.accent}
                      trailing={
                        <AppButton
                          label="Delete"
                          variant="danger"
                          size="sm"
                          onPress={() => deleteUnit(unit.id, unit.name)}
                        />
                      }
                      isLast={idx === units.length - 1}
                    />
                  ))}
                </GroupedCard>
              </>
            )
          ) : families.length === 0 ? (
            <StateMessage
              icon="people-outline"
              tone="neutral"
              title="No families registered"
              message="Registered parish families will appear here."
            />
          ) : (
            <>
              <SectionHeader title="Registered Families" count={families.length} />
              <GroupedCard>
                {families.map((family, idx) => {
                  const subParts = [
                    family.houseName,
                    `${family.wardName || family.wardId} · ${family.unitName || family.unitId}`,
                  ]
                    .filter(Boolean)
                    .join(' · ');

                  return (
                    <View
                      key={family.id}
                      style={[
                        styles.familyItem,
                        idx < families.length - 1 && styles.familyDivider,
                      ]}
                    >
                      <View style={styles.familyTopRow}>
                        <View style={styles.familyTextCol}>
                          <Text style={styles.familyName}>{family.familyName}</Text>
                          <Text style={styles.familySub}>{subParts}</Text>
                        </View>
                      </View>

                      <View style={styles.familyActionRow}>
                        <AppButton
                          label="+ Add Member"
                          variant="secondary"
                          size="sm"
                          onPress={() =>
                            router.push({
                              pathname: '/adminscreens/addmember',
                              params: {
                                familyId: family.id,
                                familyName: family.familyName,
                              },
                            })
                          }
                        />
                        <AppButton
                          label="Delete"
                          variant="danger"
                          size="sm"
                          onPress={() => deleteFamily(family.id, family.familyName)}
                        />
                      </View>
                    </View>
                  );
                })}
              </GroupedCard>
            </>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Theme.colors.bg,
  },
  flex: {
    flex: 1,
  },
  centerLoader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabsWrap: {
    paddingHorizontal: Theme.spacing.lg,
    paddingTop: Theme.spacing.md,
    paddingBottom: Theme.spacing.xs,
  },
  tabsBar: {
    flexDirection: 'row',
    backgroundColor: Theme.colors.surface,
    padding: 4,
    borderRadius: Theme.radius.md,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    gap: 4,
  },
  tabPill: {
    flex: 1,
    minHeight: 40,
    borderRadius: Theme.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  tabPillActive: {
    backgroundColor: Theme.colors.accentSoft,
    borderWidth: 1,
    borderColor: 'rgba(201, 167, 92, 0.28)',
  },
  tabLabel: {
    color: Theme.colors.textSecondary,
    fontSize: 13,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  tabLabelActive: {
    color: Theme.colors.accent,
    fontWeight: '600',
  },
  content: {
    paddingHorizontal: Theme.spacing.lg,
    paddingTop: Theme.spacing.md,
  },
  numberBadge: {
    width: 36,
    height: 36,
    borderRadius: Theme.radius.md,
    backgroundColor: Theme.colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberBadgeText: {
    color: Theme.colors.accent,
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  familyItem: {
    padding: Theme.spacing.lg,
    gap: Theme.spacing.md,
  },
  familyDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.colors.border,
  },
  familyTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  familyTextCol: {
    flex: 1,
  },
  familyName: {
    color: Theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  familySub: {
    color: Theme.colors.textSecondary,
    fontSize: 13,
    marginTop: 3,
    lineHeight: 18,
  },
  familyActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Theme.spacing.md,
  },
  pressedOpacity: {
    opacity: 0.72,
  },
});
