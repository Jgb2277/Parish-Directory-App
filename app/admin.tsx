import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { signOut } from 'firebase/auth';
import { addDoc, collection, doc, getDoc, getDocs, query, updateDoc, where } from 'firebase/firestore';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '@/components/ui/AppButton';
import { GroupedCard, ListRow } from '@/components/ui/GroupedCard';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { StateMessage } from '@/components/ui/StateMessage';
import { Theme } from '@/constants/theme';
import { DEFAULT_CHURCH_ID } from '../constants/church';
import { auth, db } from '../firebaseConfig';
import { useIsAdmin } from '../hooks/useIsAdmin';
import { backfillFamilyDirectoryIndex, syncSingleFamilyToIndex } from '../utils/familyIndex';
import { sortNewestFirst } from '../utils/sort';

export default function AdminScreen() {
  const { isAdmin, loading: checkingAdmin } = useIsAdmin();
  const [pendingUsers, setPendingUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [pendingLoadError, setPendingLoadError] = useState<string | null>(null);
  const [locationRequests, setLocationRequests] = useState<any[]>([]);
  const [loadingLocationRequests, setLoadingLocationRequests] = useState(true);
  const [locationLoadError, setLocationLoadError] = useState<string | null>(null);
  const [processingUserId, setProcessingUserId] = useState<string | null>(null);
  const [approvingUserId, setApprovingUserId] = useState<string | null>(null);
  const [processingRequestId, setProcessingRequestId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const router = useRouter();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!checkingAdmin && !isAdmin) {
      router.replace('/(tabs)');
    }
  }, [checkingAdmin, isAdmin]);

  useFocusEffect(
    useCallback(() => {
      if (isAdmin) {
        fetchPendingUsers();
        fetchLocationRequests();
        if (auth.currentUser) {
          void backfillFamilyDirectoryIndex();
        }
      }
    }, [isAdmin])
  );

  async function onRefresh() {
    setRefreshing(true);
    await Promise.all([fetchPendingUsers(), fetchLocationRequests()]);
    setRefreshing(false);
  }

  async function fetchLocationRequests() {
    if (!auth.currentUser) {
      setLoadingLocationRequests(false);
      return;
    }
    setLocationLoadError(null);
    try {
      const q = query(
        collection(db, 'wardUnitChangeRequests'),
        where('churchId', '==', DEFAULT_CHURCH_ID),
        where('status', '==', 'pending')
      );

      const snapshot = await getDocs(q);

      const requests = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      setLocationRequests(sortNewestFirst(requests));
    } catch (error: any) {
      console.warn('❌ ERROR LOADING LOCATION REQUESTS:', error?.code, error?.message, error);
      setLocationLoadError(error?.message || 'Failed to load ward/unit change requests');
      Alert.alert('Error', 'Failed to load ward/unit change requests');
    } finally {
      setLoadingLocationRequests(false);
    }
  }

  async function fetchPendingUsers() {
    if (!auth.currentUser) {
      setLoading(false);
      return;
    }
    setPendingLoadError(null);
    try {
      const q = query(
        collection(db, 'users'),
        where('status', '==', 'pending')
      );
      const snapshot = await getDocs(q);
      const users = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      setPendingUsers(sortNewestFirst(users));
    } catch (error: any) {
      console.warn('❌ ERROR LOADING PENDING USERS:', error?.code, error?.message, error);
      setPendingLoadError(error?.message || 'Failed to load pending users');
      Alert.alert('Error', 'Failed to load pending users');
    } finally {
      setLoading(false);
    }
  }

  async function handleApprove(userId: string) {
    if (approvingUserId || processingUserId === userId) return;
    setApprovingUserId(userId);
    setProcessingUserId(userId);
    try {
      console.log('========== APPROVING USER ==========');

      const userRef = doc(db, 'users', userId);
      const userSnapshot = await getDoc(userRef);

      if (!userSnapshot.exists()) {
        Alert.alert('Error', 'User request not found');
        return;
      }

      const userData = userSnapshot.data();

      console.log('User:', userData.fullName);
      console.log('Family:', userData.familyName);
      console.log('Ward:', userData.wardName);
      console.log('Ward ID:', userData.wardId);
      console.log('Unit:', userData.unitName);
      console.log('Unit ID:', userData.unitId);

      if (
        !userData.familyName ||
        !userData.wardId ||
        !userData.unitId
      ) {
        Alert.alert(
          'Missing Information',
          'Family name, ward and unit are required before approval.'
        );
        return;
      }

      let familyId = '';

      if (userData.selectedFamilyId) {
        try {
          const selectedFamSnap = await getDoc(doc(db, 'families', userData.selectedFamilyId));
          if (selectedFamSnap.exists()) {
            familyId = selectedFamSnap.id;
            console.log('✅ LINKED TO SELECTED FAMILY:', familyId);
          }
        } catch (selErr) {
          console.warn('Selected family lookup failed, falling back to name query:', selErr);
        }
      }

      if (!familyId) {
        // Check if this family already exists
        const familyQuery = query(
          collection(db, 'families'),
          where('familyName', '==', userData.familyName),
          where('wardId', '==', userData.wardId),
          where('unitId', '==', userData.unitId)
        );

        const familySnapshot = await getDocs(familyQuery);

        if (!familySnapshot.empty) {
          const existingFamily = familySnapshot.docs[0];
          familyId = existingFamily.id;
          console.log('✅ EXISTING FAMILY FOUND:', familyId);
        } else {
          const familyRef = await addDoc(
            collection(db, 'families'),
            {
              familyName: userData.familyName,
              wardId: userData.wardId,
              wardName: userData.wardName || '',
              unitId: userData.unitId,
              unitName: userData.unitName || '',
              houseName: userData.houseName || '',
              phone1: userData.phone || '',
              phone2: '',
              email: userData.email || '',
              photoUrl: '',
              memberCount: 0,
              churchId: userData.churchId || DEFAULT_CHURCH_ID,
              createdAt: new Date().toISOString(),
            }
          );

          familyId = familyRef.id;
          console.log('✅ NEW FAMILY CREATED:', familyId);

          try {
            await syncSingleFamilyToIndex(familyId, {
              familyName: userData.familyName,
              houseName: userData.houseName || '',
              wardId: userData.wardId,
              wardName: userData.wardName || '',
              unitId: userData.unitId,
              unitName: userData.unitName || '',
              churchId: userData.churchId || DEFAULT_CHURCH_ID,
            });
          } catch (idxErr) {
            console.warn('familyDirectoryIndex sync skipped:', idxErr);
          }
        }
      }

      // Add user as family member (prevent duplicate member creation on retries)
      const existingMemberSnap = await getDocs(
        query(collection(db, 'members'), where('userId', '==', userId))
      );

      if (!existingMemberSnap.empty) {
        console.log('✅ EXISTING MEMBER REUSED:', existingMemberSnap.docs[0].id);
      } else {
        const memberRef = await addDoc(
          collection(db, 'members'),
          {
            familyId: familyId,
            fullName: userData.fullName,
            baptismName: userData.baptismName || '',
            role: userData.roleInFamily || 'Member',
            gender: userData.gender || '',
            dob: userData.dob || '',
            marriageDate: userData.marriageDate || '',
            occupation: userData.occupation || '',
            phone: userData.phone || '',
            email: userData.email || '',
            userId: userId,
            churchId: userData.churchId || DEFAULT_CHURCH_ID,
            createdAt: new Date().toISOString(),
          }
        );

        console.log('✅ MEMBER CREATED:', memberRef.id);
      }

      // Approve user
      await updateDoc(doc(db, 'users', userId), {
        status: 'approved',
        familyId: familyId,
        churchId: userData.churchId || DEFAULT_CHURCH_ID,
        approvedAt: new Date().toISOString(),
      });

      console.log('✅ USER STATUS UPDATED TO APPROVED');

      // Update family member count
      const membersQuery = query(
        collection(db, 'members'),
        where('familyId', '==', familyId)
      );

      const membersSnapshot = await getDocs(membersQuery);
      const count = membersSnapshot.docs.length;

      await updateDoc(doc(db, 'families', familyId), {
        memberCount: count,
      });

      console.log('✅ FAMILY MEMBER COUNT UPDATED:', count);

      setPendingUsers((prev) => prev.filter((u) => u.id !== userId));

      Alert.alert(
        'Success',
        `${userData.fullName} has been approved and added to ${userData.familyName}.`
      );
    } catch (error) {
      console.log('❌ APPROVAL ERROR:', error);
      Alert.alert(
        'Error',
        'Failed to approve user. Check the console for details.'
      );
    } finally {
      setApprovingUserId(null);
      setProcessingUserId(null);
    }
  }

  async function handleReject(userId: string) {
    if (userId === auth.currentUser?.uid) {
      Alert.alert(
        'Action Not Allowed',
        'You cannot reject your own administrator account.'
      );
      return;
    }
    if (processingUserId === userId) return;
    Alert.alert(
      'Reject User',
      'Are you sure you want to reject this request?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reject',
          style: 'destructive',
          onPress: async () => {
            setProcessingUserId(userId);
            try {
              await updateDoc(doc(db, 'users', userId), {
                status: 'rejected',
              });
              setPendingUsers((prev) => prev.filter((u) => u.id !== userId));
              Alert.alert('Done', 'User rejected');
            } catch (error) {
              Alert.alert('Error', 'Failed to reject user');
            } finally {
              setProcessingUserId(null);
            }
          },
        },
      ]
    );
  }

  async function handleApproveLocationRequest(requestId: string) {
    if (processingRequestId === requestId) return;
    setProcessingRequestId(requestId);
    try {
      console.log('========== APPROVING LOCATION CHANGE ==========');

      const requestRef = doc(db, 'wardUnitChangeRequests', requestId);
      const requestSnapshot = await getDoc(requestRef);

      if (!requestSnapshot.exists()) {
        Alert.alert('Error', 'Location request not found');
        return;
      }

      const requestData = requestSnapshot.data();

      // 1. Update FAMILY if valid ID
      if (requestData.familyId) {
        await updateDoc(
          doc(db, 'families', requestData.familyId),
          {
            wardId: requestData.requestedWardId,
            wardName: requestData.requestedWardName,
            unitId: requestData.requestedUnitId,
            unitName: requestData.requestedUnitName,
          }
        );
        try {
          await syncSingleFamilyToIndex(requestData.familyId, {
            wardId: requestData.requestedWardId,
            wardName: requestData.requestedWardName,
            unitId: requestData.requestedUnitId,
            unitName: requestData.requestedUnitName,
          });
        } catch (idxErr) {
          console.warn('familyDirectoryIndex update skipped:', idxErr);
        }
      }

      // 2. Update USER if valid ID
      if (requestData.userId) {
        await updateDoc(
          doc(db, 'users', requestData.userId),
          {
            wardId: requestData.requestedWardId,
            wardName: requestData.requestedWardName,
            unitId: requestData.requestedUnitId,
            unitName: requestData.requestedUnitName,
          }
        );
      }

      // 3. Mark request approved
      await updateDoc(requestRef, {
        status: 'approved',
        approvedAt: new Date().toISOString(),
      });

      setLocationRequests((prev) =>
        prev.filter((request) => request.id !== requestId)
      );

      Alert.alert(
        'Success',
        `${requestData.familyName} has been moved to ${requestData.requestedWardName} - ${requestData.requestedUnitName}.`
      );
    } catch (error) {
      console.log('❌ LOCATION APPROVAL ERROR:', error);
      Alert.alert('Error', 'Failed to approve ward/unit change.');
    } finally {
      setProcessingRequestId(null);
    }
  }

  async function handleRejectLocationRequest(requestId: string) {
    if (processingRequestId === requestId) return;
    Alert.alert(
      'Reject Request',
      'Are you sure you want to reject this ward/unit change?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reject',
          style: 'destructive',
          onPress: async () => {
            setProcessingRequestId(requestId);
            try {
              await updateDoc(
                doc(db, 'wardUnitChangeRequests', requestId),
                {
                  status: 'rejected',
                  rejectedAt: new Date().toISOString(),
                }
              );

              setLocationRequests((prev) =>
                prev.filter((request) => request.id !== requestId)
              );

              Alert.alert('Done', 'Ward/unit change request rejected.');
            } catch (error) {
              console.log('❌ LOCATION REJECTION ERROR:', error);
              Alert.alert('Error', 'Failed to reject request.');
            } finally {
              setProcessingRequestId(null);
            }
          },
        },
      ]
    );
  }

  async function handleLogout() {
    try {
      await signOut(auth);
      router.replace('/login');
    } catch (error: any) {
      console.error('Logout error:', error?.code, error?.message, error);
      Alert.alert('Error', error?.message || 'Failed to sign out. Please try again.');
    }
  }

  if (checkingAdmin) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={Theme.colors.accent} />
      </View>
    );
  }

  if (!isAdmin) {
    return null;
  }

  return (
    <View style={styles.container}>
      {/* Fixed Compact Church Identity Header */}
      <ScreenHeader
        title="Admin Console"
        subtitle="Marth Mariam Forane Church"
        leadingElement={
          <Image
            source={require('../assets/images/header.png')}
            style={styles.headerThumb}
            resizeMode="cover"
          />
        }
        rightAction={
          <View style={styles.headerActions}>
            <Pressable
              onPress={() => router.replace('/(tabs)')}
              accessibilityRole="button"
              accessibilityLabel="Go to Home"
              style={({ pressed }) => [
                styles.headerIconBtn,
                pressed && styles.headerIconBtnPressed,
              ]}
            >
              <Ionicons name="home-outline" size={19} color={Theme.colors.textPrimary} />
            </Pressable>

            <Pressable
              onPress={handleLogout}
              accessibilityRole="button"
              accessibilityLabel="Log out"
              style={({ pressed }) => [
                styles.headerLogoutBtn,
                pressed && { opacity: 0.75 },
              ]}
            >
              <Ionicons name="log-out-outline" size={19} color={Theme.colors.danger} />
            </Pressable>
          </View>
        }
      />

      {/* Scrollable Body */}
      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, Theme.spacing.lg) + 24 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Theme.colors.accent}
            colors={[Theme.colors.accent]}
          />
        }
      >
        {/* Quick Overview Strip */}
        <View style={styles.statsRow}>
          <View
            style={[
              styles.statCard,
              pendingUsers.length > 0 && styles.statCardHighlight,
            ]}
          >
            <View style={styles.statTopRow}>
              <Text style={styles.statNumber}>{pendingUsers.length}</Text>
              {pendingUsers.length > 0 ? (
                <View style={styles.statDot} />
              ) : null}
            </View>
            <Text style={styles.statLabel}>Pending Registrations</Text>
          </View>

          <View
            style={[
              styles.statCard,
              locationRequests.length > 0 && styles.statCardHighlight,
            ]}
          >
            <View style={styles.statTopRow}>
              <Text style={styles.statNumber}>{locationRequests.length}</Text>
              {locationRequests.length > 0 ? (
                <View style={styles.statDot} />
              ) : null}
            </View>
            <Text style={styles.statLabel}>Ward / Unit Requests</Text>
          </View>
        </View>

        {/* Compact Queue Summary or Active Approval Queues */}
        {loading || loadingLocationRequests ? (
          <View style={styles.compactQueueSection}>
            <GroupedCard style={styles.compactLoadingCard}>
              <ActivityIndicator size="small" color={Theme.colors.accent} />
            </GroupedCard>
          </View>
        ) : pendingUsers.length === 0 &&
          locationRequests.length === 0 &&
          !pendingLoadError &&
          !locationLoadError ? (
          <View style={styles.compactQueueSection}>
            <GroupedCard>
              <ListRow
                title="All Caught Up"
                subtitle="No pending registrations or ward/unit transfer requests"
                icon="checkmark-circle-outline"
                iconColor={Theme.colors.success}
                isLast
              />
            </GroupedCard>
          </View>
        ) : (
          <>
            {(pendingUsers.length > 0 || pendingLoadError) && (
              <View style={styles.section}>
                <SectionHeader title="Pending Registrations" count={pendingUsers.length} />

                {pendingLoadError ? (
                  <StateMessage
                    tone="error"
                    icon="alert-circle-outline"
                    title="Unable to Load Registrations"
                    message={pendingLoadError}
                    actionLabel="Retry"
                    onAction={fetchPendingUsers}
                  />
                ) : (
                  <View style={styles.cardStack}>
                    {pendingUsers.map((user) => {
                      const isProcessing = processingUserId === user.id;
                      return (
                        <GroupedCard key={user.id} style={styles.requestCard}>
                          <View style={styles.requestHeaderRow}>
                            <Text style={[styles.requestTitle, styles.requestTitleFlex]}>
                              {user.fullName}
                            </Text>
                            {user.emailVerified === true ? (
                              <View style={[styles.verifyPill, styles.verifyPillSuccess]}>
                                <Ionicons
                                  name="checkmark-circle"
                                  size={13}
                                  color={Theme.colors.success}
                                />
                                <Text style={[styles.verifyPillText, styles.verifyPillTextSuccess]}>
                                  Email Verified
                                </Text>
                              </View>
                            ) : user.emailVerified === false ? (
                              <View style={[styles.verifyPill, styles.verifyPillWarning]}>
                                <Ionicons
                                  name="alert-circle-outline"
                                  size={13}
                                  color={Theme.colors.warning}
                                />
                                <Text style={[styles.verifyPillText, styles.verifyPillTextWarning]}>
                                  Email Unverified
                                </Text>
                              </View>
                            ) : null}
                          </View>

                          <View style={styles.metaList}>
                            <View style={styles.metaRow}>
                              <Ionicons name="people-outline" size={15} color={Theme.colors.textSecondary} />
                              <Text style={styles.metaText}>{user.familyName || 'Not specified'}</Text>
                            </View>
                            <View style={styles.metaRow}>
                              <Ionicons name="location-outline" size={15} color={Theme.colors.textSecondary} />
                              <Text style={styles.metaText}>
                                {user.wardName || 'Not specified'} · {user.unitName || 'Not specified'}
                              </Text>
                            </View>
                            <View style={styles.metaRow}>
                              <Ionicons name="mail-outline" size={15} color={Theme.colors.textSecondary} />
                              <Text style={styles.metaText}>{user.email}</Text>
                            </View>
                            <View style={styles.metaRow}>
                              <Ionicons name="call-outline" size={15} color={Theme.colors.textSecondary} />
                              <Text style={[styles.metaText, Theme.typography.tabularNums]}>
                                {user.phone}
                              </Text>
                            </View>
                          </View>

                          <View style={styles.actionRow}>
                            <AppButton
                              label={approvingUserId === user.id ? 'Approving...' : 'Approve'}
                              icon="checkmark-outline"
                              variant="primary"
                              size="sm"
                              loading={approvingUserId === user.id || isProcessing}
                              disabled={approvingUserId === user.id || isProcessing}
                              onPress={() => handleApprove(user.id)}
                              style={styles.actionButtonFlex}
                            />
                            <AppButton
                              label="Reject"
                              icon="close-outline"
                              variant="danger"
                              size="sm"
                              disabled={isProcessing}
                              onPress={() => handleReject(user.id)}
                              style={styles.actionButtonFlex}
                            />
                          </View>
                        </GroupedCard>
                      );
                    })}
                  </View>
                )}
              </View>
            )}

            {(locationRequests.length > 0 || locationLoadError) && (
              <View style={styles.section}>
                <SectionHeader title="Ward & Unit Change Requests" count={locationRequests.length} />

                {locationLoadError ? (
                  <StateMessage
                    tone="error"
                    icon="alert-circle-outline"
                    title="Unable to Load Location Requests"
                    message={locationLoadError}
                    actionLabel="Retry"
                    onAction={fetchLocationRequests}
                  />
                ) : (
                  <View style={styles.cardStack}>
                    {locationRequests.map((request) => {
                      const isProcessing = processingRequestId === request.id;
                      return (
                        <GroupedCard key={request.id} style={styles.requestCard}>
                          <Text style={styles.requestTitle}>{request.familyName}</Text>

                          <View style={styles.locationTransferBox}>
                            <Text style={styles.locationCurrent} numberOfLines={2}>
                              {request.currentWardName} — {request.currentUnitName}
                            </Text>
                            <Ionicons
                              name="arrow-forward"
                              size={16}
                              color={Theme.colors.accent}
                              style={styles.transferArrow}
                            />
                            <Text style={styles.locationRequested} numberOfLines={2}>
                              {request.requestedWardName} — {request.requestedUnitName}
                            </Text>
                          </View>

                          <View style={styles.actionRow}>
                            <AppButton
                              label="Approve"
                              icon="checkmark-outline"
                              variant="primary"
                              size="sm"
                              loading={isProcessing}
                              disabled={isProcessing}
                              onPress={() => handleApproveLocationRequest(request.id)}
                              style={styles.actionButtonFlex}
                            />
                            <AppButton
                              label="Reject"
                              icon="close-outline"
                              variant="danger"
                              size="sm"
                              disabled={isProcessing}
                              onPress={() => handleRejectLocationRequest(request.id)}
                              style={styles.actionButtonFlex}
                            />
                          </View>
                        </GroupedCard>
                      );
                    })}
                  </View>
                )}
              </View>
            )}
          </>
        )}

        {/* Directory Management */}
        <View style={styles.section}>
          <SectionHeader title="Directory Management" />
          <GroupedCard>
            <ListRow
              title="Add New Ward"
              subtitle="Create a new parish ward"
              icon="add-circle-outline"
              iconColor={Theme.colors.accent}
              showChevron
              onPress={() => router.push('/adminscreens/addward')}
            />
            <ListRow
              title="Add New Unit"
              subtitle="Add a unit under an existing ward"
              icon="layers-outline"
              iconColor={Theme.colors.accent}
              showChevron
              onPress={() => router.push('/adminscreens/addunit')}
            />
            <ListRow
              title="Add New Family"
              subtitle="Register a new parish family"
              icon="people-outline"
              iconColor={Theme.colors.textSecondary}
              showChevron
              onPress={() => router.push('/adminscreens/addfamily')}
            />
            <ListRow
              title="Manage / Delete Data"
              subtitle="Edit or remove wards, units, and families"
              icon="folder-open-outline"
              iconColor={Theme.colors.textSecondary}
              showChevron
              isLast
              onPress={() => router.push('/adminscreens/managedata')}
            />
          </GroupedCard>
        </View>

        {/* Parish Team & Contacts */}
        <View style={styles.section}>
          <SectionHeader title="Parish Team & Contacts" />
          <GroupedCard>
            <ListRow
              title="Manage Church Officials"
              subtitle="Add or update parish priests and executives"
              icon="person-circle-outline"
              iconColor={Theme.colors.textSecondary}
              showChevron
              onPress={() => router.push('/adminscreens/manageofficials')}
            />
            <ListRow
              title="Manage Help Contacts"
              subtitle="Update support and emergency contacts"
              icon="call-outline"
              iconColor={Theme.colors.textSecondary}
              showChevron
              isLast
              onPress={() => router.push('/adminscreens/managecontacts')}
            />
          </GroupedCard>
        </View>

        {/* Church Content */}
        <View style={styles.section}>
          <SectionHeader title="Church Content" />
          <GroupedCard>
            <ListRow
              title="Post Announcement"
              subtitle="General notices and death announcements"
              icon="megaphone-outline"
              iconColor={Theme.colors.textSecondary}
              showChevron
              onPress={() => router.push('/adminscreens/addannouncement')}
            />
            <ListRow
              title="Add Event"
              subtitle="Schedule parish meetings and celebrations"
              icon="calendar-outline"
              iconColor={Theme.colors.textSecondary}
              showChevron
              onPress={() => router.push('/adminscreens/addevent')}
            />
            <ListRow
              title="Mass Timings"
              subtitle="Configure daily and Sunday Holy Mass schedule"
              icon="time-outline"
              iconColor={Theme.colors.textSecondary}
              showChevron
              isLast
              onPress={() => router.push('/adminscreens/addmasstiming')}
            />
          </GroupedCard>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Theme.colors.bg,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Theme.colors.bg,
  },
  headerThumb: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Theme.colors.borderStrong,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Theme.spacing.sm,
  },
  headerIconBtn: {
    width: 44,
    height: 44,
    borderRadius: Theme.radius.md,
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIconBtnPressed: {
    backgroundColor: Theme.colors.surface,
    opacity: 0.85,
  },
  headerLogoutBtn: {
    width: 44,
    height: 44,
    borderRadius: Theme.radius.md,
    backgroundColor: Theme.colors.dangerSoft,
    borderWidth: 1,
    borderColor: 'rgba(200, 90, 84, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollArea: {
    flex: 1,
    backgroundColor: Theme.colors.bg,
  },
  scrollContent: {
    paddingHorizontal: Theme.spacing.lg,
    paddingTop: Theme.spacing.lg,
  },
  statsRow: {
    flexDirection: 'row',
    gap: Theme.spacing.md,
  },
  statCard: {
    flex: 1,
    backgroundColor: Theme.colors.surface,
    borderRadius: Theme.radius.lg,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    paddingVertical: Theme.spacing.lg,
    paddingHorizontal: Theme.spacing.lg,
  },
  statCardHighlight: {
    borderColor: 'rgba(212, 154, 74, 0.35)',
    backgroundColor: 'rgba(212, 154, 74, 0.06)',
  },
  statTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statNumber: {
    fontSize: 28,
    fontWeight: '600',
    color: Theme.colors.textPrimary,
    ...Theme.typography.tabularNums,
  },
  statDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Theme.colors.warning,
  },
  statLabel: {
    ...Theme.typography.caption,
    color: Theme.colors.textSecondary,
    marginTop: 4,
  },
  section: {
    marginTop: Theme.spacing.xl,
  },
  compactQueueSection: {
    marginTop: Theme.spacing.md,
  },
  compactLoadingCard: {
    paddingVertical: Theme.spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardStack: {
    gap: Theme.spacing.md,
  },
  requestCard: {
    padding: Theme.spacing.lg,
  },
  requestTitle: {
    ...Theme.typography.rowTitle,
    fontWeight: '600',
    color: Theme.colors.textPrimary,
    marginBottom: Theme.spacing.sm,
  },
  requestHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Theme.spacing.sm,
    marginBottom: Theme.spacing.sm,
  },
  requestTitleFlex: {
    flex: 1,
    marginBottom: 0,
  },
  verifyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Theme.radius.full,
  },
  verifyPillSuccess: {
    backgroundColor: Theme.colors.successSoft,
  },
  verifyPillWarning: {
    backgroundColor: Theme.colors.warningSoft,
  },
  verifyPillText: {
    fontSize: 11,
    fontWeight: '600',
  },
  verifyPillTextSuccess: {
    color: Theme.colors.success,
  },
  verifyPillTextWarning: {
    color: Theme.colors.warning,
  },
  metaList: {
    gap: 6,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Theme.spacing.sm,
  },
  metaText: {
    ...Theme.typography.caption,
    color: Theme.colors.textSecondary,
    flex: 1,
  },
  locationTransferBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Theme.colors.surfaceElevated,
    borderRadius: Theme.radius.md,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    paddingHorizontal: Theme.spacing.md,
    paddingVertical: Theme.spacing.sm,
    gap: Theme.spacing.sm,
  },
  locationCurrent: {
    flex: 1,
    ...Theme.typography.caption,
    color: Theme.colors.textSecondary,
  },
  transferArrow: {
    flexShrink: 0,
  },
  locationRequested: {
    flex: 1,
    ...Theme.typography.caption,
    fontWeight: '600',
    color: Theme.colors.textPrimary,
  },
  actionRow: {
    flexDirection: 'row',
    gap: Theme.spacing.sm,
    marginTop: Theme.spacing.lg,
  },
  actionButtonFlex: {
    flex: 1,
  },
});
