import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams } from 'expo-router';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GroupedCard, ListRow } from '@/components/ui/GroupedCard';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { StateMessage } from '@/components/ui/StateMessage';
import { Theme } from '@/constants/theme';
import { db } from '../firebaseConfig';
import { useIsAdmin } from '../hooks/useIsAdmin';
import { sortMembers } from '../utils/sort';

function isHeadMember(member: any): boolean {
  if (member?.isHead === true) return true;
  const label = String(
    member?.relation ?? member?.relationship ?? member?.role ?? ''
  ).trim();
  return /^head(\s+of\s+family)?$/i.test(label);
}

export default function FamilyDetailScreen() {
  const { familyId, familyName } = useLocalSearchParams();
  const { isAdmin } = useIsAdmin();
  const insets = useSafeAreaInsets();
  const [family, setFamily] = useState<any>(null);
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [deletingMemberId, setDeletingMemberId] = useState<string | null>(null);

  const rawFamilyName = Array.isArray(familyName) ? familyName[0] : familyName;
  const headerTitle =
    family?.familyName ||
    (typeof rawFamilyName === 'string' ? decodeURIComponent(rawFamilyName) : 'Family');
  const headerSubtitle = family?.wardName
    ? `${family.wardName}${family.unitName ? ` · ${family.unitName}` : ''}`
    : undefined;

  useEffect(() => {
    fetchFamily();
  }, []);

  async function fetchFamily() {
    setLoadError(null);
    setLoading(true);
    try {
      const rawId = Array.isArray(familyId) ? familyId[0] : familyId;
      if (!rawId) {
        setLoading(false);
        return;
      }
      const id = rawId;
      const docRef = doc(db, 'families', id);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        setFamily({ id: docSnap.id, ...docSnap.data() });
      }

      const membersQuery = query(
        collection(db, 'members'),
        where('familyId', '==', id)
      );

      const membersSnapshot = await getDocs(membersQuery);

      const membersData = membersSnapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));
      setMembers(sortMembers(membersData));
    } catch (error: any) {
      console.warn('Error fetching family detail:', error?.code, error?.message, error);
      setLoadError(error?.message || 'Failed to load family details.');
    } finally {
      setLoading(false);
    }
  }

  async function callPhone(phone: string) {
    if (!phone) {
      Alert.alert('No Number', 'No phone number is available.');
      return;
    }
    const cleanPhone = phone.replace(/[^0-9+]/g, '');
    const url = `tel:${cleanPhone}`;
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert(
          'Phone Call',
          `Direct phone dialer is unavailable on this device.\n\nPhone: ${phone}`
        );
      }
    } catch {
      Alert.alert('Phone Call', `Unable to make phone call to ${phone}`);
    }
  }

  async function sendEmail(email: string) {
    if (!email) {
      Alert.alert('No Email', 'No email address is available.');
      return;
    }
    const url = `mailto:${email.trim()}`;
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert(
          'Email',
          `No mail app is available on this device.\n\nEmail: ${email}`
        );
      }
    } catch {
      Alert.alert('Email', `Unable to open email client for ${email}`);
    }
  }

  function handleRemoveMember(member: any) {
    if (!isAdmin || !member?.id || deletingMemberId === member.id) return;
    const memberName = member.fullName || member.name || 'this member';
    const targetFamilyName = family?.familyName || headerTitle || 'this family';

    Alert.alert(
      'Remove Member',
      `Remove ${memberName} from ${targetFamilyName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            setDeletingMemberId(member.id);
            try {
              await deleteDoc(doc(db, 'members', member.id));

              const nextCount = Math.max(
                0,
                (typeof family?.memberCount === 'number'
                  ? family.memberCount
                  : members.length) - 1
              );

              if (family?.id) {
                await updateDoc(doc(db, 'families', family.id), {
                  memberCount: nextCount,
                });
              }

              setMembers((prev) => prev.filter((m) => m.id !== member.id));
              setFamily((prev: any) =>
                prev ? { ...prev, memberCount: nextCount } : prev
              );
            } catch (error: any) {
              console.warn('Error removing member:', error?.code, error?.message, error);
              Alert.alert('Error', error?.message || 'Failed to remove member.');
            } finally {
              setDeletingMemberId(null);
            }
          },
        },
      ]
    );
  }

  const familyInitial = family?.familyName
    ? String(family.familyName).trim().charAt(0).toUpperCase()
    : 'F';

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />

      <ScreenHeader
        title={headerTitle}
        subtitle={headerSubtitle}
        showBack
      />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Theme.colors.accent} />
        </View>
      ) : loadError ? (
        <View style={styles.paddedCenter}>
          <StateMessage
            tone="error"
            icon="alert-circle-outline"
            title="Unable to Load Family"
            message={loadError}
            actionLabel="Retry"
            onAction={fetchFamily}
          />
        </View>
      ) : !family ? (
        <View style={styles.paddedCenter}>
          <StateMessage
            icon="people-outline"
            title="Family Not Found"
            message="This family record could not be located in the directory."
          />
        </View>
      ) : (
        <ScrollView
          style={styles.container}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, Theme.spacing.lg) + 24 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Family Profile & Contact Card */}
          <GroupedCard>
            <View style={styles.profileHeaderBlock}>
              {family.photoUrl ? (
                <Image source={{ uri: family.photoUrl }} style={styles.familyPhoto} />
              ) : (
                <View style={styles.familyAvatar}>
                  <Text style={styles.familyAvatarText}>{familyInitial}</Text>
                </View>
              )}

              <View style={styles.profileInfo}>
                <Text style={styles.familyName}>{family.familyName}</Text>
                {family.houseName ? (
                  <Text style={styles.houseName}>{family.houseName}</Text>
                ) : null}
                {family.wardName ? (
                  <View style={styles.locationPill}>
                    <Text style={styles.locationPillText}>
                      {family.wardName}
                      {family.unitName ? ` · ${family.unitName}` : ''}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>

            <View style={styles.cardDivider} />

            {family.phone1 ? (
              <ListRow
                title={family.phone1}
                subtitle="Primary Phone"
                icon="call-outline"
                iconColor={Theme.colors.accent}
                showChevron
                isLast={!family.phone2 && !family.email}
                onPress={() => callPhone(family.phone1)}
              />
            ) : (
              <ListRow
                title="Not provided"
                subtitle="Primary Phone"
                icon="call-outline"
                iconColor={Theme.colors.textMuted}
                isLast={!family.phone2 && !family.email}
              />
            )}

            {family.phone2 ? (
              <ListRow
                title={family.phone2}
                subtitle="Alternate Phone"
                icon="call-outline"
                iconColor={Theme.colors.textSecondary}
                showChevron
                isLast={!family.email}
                onPress={() => callPhone(family.phone2)}
              />
            ) : null}

            {family.email ? (
              <ListRow
                title={family.email}
                subtitle="Email Address"
                icon="mail-outline"
                iconColor={Theme.colors.textSecondary}
                showChevron
                isLast
                onPress={() => sendEmail(family.email)}
              />
            ) : null}
          </GroupedCard>

          {/* Members List */}
          <View style={styles.section}>
            <SectionHeader title="Members" count={members.length} />

            {members.length === 0 ? (
              <StateMessage
                icon="person-outline"
                title="No Members Listed"
                message="Family member profiles have not been added yet."
              />
            ) : (
              <GroupedCard>
                {members.map((member: any, index: number) => {
                  const isHead = isHeadMember(member);
                  const memberName = member.fullName || member.name || 'Unnamed Member';
                  const memberInitial = memberName.charAt(0).toUpperCase();
                  const roleLabel = member.role || member.relation || 'Member';
                  const subParts = [roleLabel];
                  if (member.occupation) subParts.push(member.occupation);

                  const metaLineParts: string[] = [];
                  if (member.baptismName) metaLineParts.push(`Baptism: ${member.baptismName}`);
                  if (member.dob) metaLineParts.push(`DOB: ${member.dob}`);
                  if (member.marriageDate) metaLineParts.push(`Marriage: ${member.marriageDate}`);
                  if (member.bloodGroup) metaLineParts.push(`Blood: ${member.bloodGroup}`);

                  return (
                    <View key={member.id || index}>
                      <View style={styles.memberRow}>
                        {member.profilePhoto ? (
                          <Image
                            source={{ uri: member.profilePhoto }}
                            style={styles.memberPhoto}
                          />
                        ) : (
                          <View style={styles.memberAvatar}>
                            <Text style={styles.memberAvatarText}>{memberInitial}</Text>
                          </View>
                        )}

                        <View style={styles.memberBody}>
                          <View style={styles.memberNameRow}>
                            <Text style={styles.memberName} numberOfLines={1}>
                              {memberName}
                            </Text>
                            {isHead ? (
                              <View style={styles.headPill}>
                                <Text style={styles.headPillText}>Head</Text>
                              </View>
                            ) : null}
                          </View>
                          <Text style={styles.memberRole}>{subParts.join(' · ')}</Text>
                          {metaLineParts.length > 0 ? (
                            <Text style={styles.memberMeta}>
                              {metaLineParts.join('  ·  ')}
                            </Text>
                          ) : null}
                        </View>

                        {(member.phone || isAdmin) ? (
                          <View style={styles.memberActionsRow}>
                            {member.phone ? (
                              <Pressable
                                onPress={() => callPhone(member.phone)}
                                hitSlop={4}
                                accessibilityRole="button"
                                accessibilityLabel={`Call ${memberName}`}
                                style={({ pressed }) => [
                                  styles.memberCallBtn,
                                  pressed && styles.memberCallBtnPressed,
                                ]}
                              >
                                <Ionicons name="call-outline" size={18} color={Theme.colors.accent} />
                              </Pressable>
                            ) : null}

                            {isAdmin ? (
                              <Pressable
                                onPress={() => handleRemoveMember(member)}
                                disabled={deletingMemberId === member.id}
                                hitSlop={4}
                                accessibilityRole="button"
                                accessibilityLabel={`Remove ${memberName}`}
                                style={({ pressed }) => [
                                  styles.memberDeleteBtn,
                                  pressed && styles.memberDeleteBtnPressed,
                                ]}
                              >
                                {deletingMemberId === member.id ? (
                                  <ActivityIndicator size="small" color={Theme.colors.danger} />
                                ) : (
                                  <Ionicons name="trash-outline" size={18} color={Theme.colors.danger} />
                                )}
                              </Pressable>
                            ) : null}
                          </View>
                        ) : null}
                      </View>
                      {index < members.length - 1 ? <View style={styles.insetDivider} /> : null}
                    </View>
                  );
                })}
              </GroupedCard>
            )}
          </View>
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
  container: {
    flex: 1,
    backgroundColor: Theme.colors.bg,
  },
  content: {
    padding: Theme.spacing.lg,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Theme.colors.bg,
  },
  paddedCenter: {
    padding: Theme.spacing.lg,
  },
  profileHeaderBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Theme.spacing.lg,
    gap: Theme.spacing.lg,
  },
  familyPhoto: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 1,
    borderColor: Theme.colors.borderStrong,
  },
  familyAvatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  familyAvatarText: {
    fontSize: 26,
    fontWeight: '600',
    color: Theme.colors.accent,
  },
  profileInfo: {
    flex: 1,
    alignItems: 'flex-start',
  },
  familyName: {
    ...Theme.typography.screenTitle,
    color: Theme.colors.textPrimary,
  },
  houseName: {
    ...Theme.typography.body,
    color: Theme.colors.textSecondary,
    marginTop: 2,
  },
  locationPill: {
    marginTop: Theme.spacing.sm,
    backgroundColor: Theme.colors.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Theme.radius.full,
  },
  locationPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: Theme.colors.accent,
  },
  cardDivider: {
    height: 1,
    backgroundColor: Theme.colors.border,
  },
  section: {
    marginTop: Theme.spacing.xl,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Theme.spacing.lg,
    paddingVertical: Theme.spacing.md,
    gap: Theme.spacing.md,
    minHeight: 62,
  },
  memberPhoto: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Theme.colors.borderStrong,
  },
  memberAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberAvatarText: {
    fontSize: 16,
    fontWeight: '600',
    color: Theme.colors.accent,
  },
  memberBody: {
    flex: 1,
  },
  memberNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Theme.spacing.sm,
  },
  memberName: {
    ...Theme.typography.rowTitle,
    color: Theme.colors.textPrimary,
    flexShrink: 1,
  },
  headPill: {
    backgroundColor: Theme.colors.accentSoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Theme.radius.full,
  },
  headPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: Theme.colors.accent,
  },
  memberRole: {
    ...Theme.typography.caption,
    color: Theme.colors.textSecondary,
    marginTop: 2,
  },
  memberMeta: {
    fontSize: 12,
    color: Theme.colors.textMuted,
    marginTop: 4,
    lineHeight: 17,
    ...Theme.typography.tabularNums,
  },
  memberCallBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberCallBtnPressed: {
    backgroundColor: Theme.colors.accentSoft,
    borderColor: Theme.colors.accent,
  },
  memberActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Theme.spacing.xs,
  },
  memberDeleteBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Theme.colors.dangerSoft,
    borderWidth: 1,
    borderColor: 'rgba(200, 90, 84, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberDeleteBtnPressed: {
    opacity: 0.72,
  },
  insetDivider: {
    height: 1,
    backgroundColor: Theme.colors.border,
    marginLeft: Theme.spacing.lg,
  },
});
