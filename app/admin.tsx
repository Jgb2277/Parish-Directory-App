import { useFocusEffect, useRouter } from 'expo-router';
import { signOut } from 'firebase/auth';
import { addDoc, collection, doc, getDoc, getDocs, query, updateDoc, where } from 'firebase/firestore';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ImageBackground, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { auth, db } from '../firebaseConfig';
import { useIsAdmin } from '../hooks/useIsAdmin';
import { DEFAULT_CHURCH_ID } from '../constants/church';
import { sortNewestFirst } from '../utils/sort';

export default function AdminScreen() {
  const { isAdmin, loading: checkingAdmin } = useIsAdmin();
  const [pendingUsers, setPendingUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [locationRequests, setLocationRequests] = useState<any[]>([]);
  const [loadingLocationRequests, setLoadingLocationRequests] = useState(true);
  const [processingUserId, setProcessingUserId] = useState<string | null>(null);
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
    try {
      const q = query(
        collection(db, 'wardUnitChangeRequests'),
        where('churchId', '==', DEFAULT_CHURCH_ID),
        where('status', '==', 'pending')
      );

      const snapshot = await getDocs(q);

      const requests = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      setLocationRequests(sortNewestFirst(requests));

    } catch (error: any) {
      console.warn('❌ ERROR LOADING LOCATION REQUESTS:', error?.code, error?.message, error);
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
    try {
      const q = query(
        collection(db, 'users'),
        where('status', '==', 'pending')
      );
      const snapshot = await getDocs(q);
      const users = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setPendingUsers(sortNewestFirst(users));
    } catch (error: any) {
      console.warn('❌ ERROR LOADING PENDING USERS:', error?.code, error?.message, error);
      Alert.alert('Error', 'Failed to load pending users');
    } finally {
      setLoading(false);
    }
  }

  async function handleApprove(userId: string) {
    if (processingUserId === userId) return;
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

      // Check if this family already exists
      const familyQuery = query(
        collection(db, 'families'),
        where('familyName', '==', userData.familyName),
        where('wardId', '==', userData.wardId),
        where('unitId', '==', userData.unitId)
      );

      const familySnapshot = await getDocs(familyQuery);

      let familyId: string;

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
      }

      // Add user as family member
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

      setPendingUsers(prev => prev.filter(u => u.id !== userId));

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
      setProcessingUserId(null);
    }
  }

  async function handleReject(userId: string) {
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
                status: 'rejected'
              });
              setPendingUsers(prev => prev.filter(u => u.id !== userId));
              Alert.alert('Done', 'User rejected');
            } catch (error) {
              Alert.alert('Error', 'Failed to reject user');
            } finally {
              setProcessingUserId(null);
            }
          }
        }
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

      setLocationRequests(prev =>
        prev.filter(request => request.id !== requestId)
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

              setLocationRequests(prev =>
                prev.filter(request => request.id !== requestId)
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
        <ActivityIndicator size="large" color="#1a4c8b" />
      </View>
    );
  }

  if (!isAdmin) {
    return null;
  }

  return (
    <View style={styles.container}>
      {/* Fixed Single Church Hero Header */}
      <ImageBackground
        source={require('../assets/images/header.png')}
        style={[styles.header, { paddingTop: Math.max(insets.top, 20) + 8 }]}
        imageStyle={styles.headerImage}
      >
        <View style={styles.headerOverlay} pointerEvents="none" />

        {/* Top Navigation Row: Back / Home button, Admin badge, Logout button */}
        <View style={styles.headerNavRow}>
          <TouchableOpacity
            style={styles.navButton}
            onPress={() => router.replace('/(tabs)')}
            activeOpacity={0.75}
          >
            <Text style={styles.navButtonText}>‹ Home</Text>
          </TouchableOpacity>

          <View style={styles.adminBadge}>
            <Text style={styles.adminBadgeText}>Admin Panel</Text>
          </View>

          <TouchableOpacity
            style={styles.logoutButton}
            onPress={handleLogout}
            activeOpacity={0.75}
          >
            <Text style={styles.logoutButtonText}>Logout</Text>
          </TouchableOpacity>
        </View>

        {/* Church Identity */}
        <View style={styles.churchIdentityWrap}>
          <Text style={styles.churchTitle}>Marth Mariam Forane Church</Text>
          <Text style={styles.churchSubtitle}>Thuruthy Parish Administration</Text>
        </View>
      </ImageBackground>

      {/* Scrollable Content Below Header */}
      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 20) + 24 }
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#3b82f6"
            colors={['#3b82f6']}
          />
        }
      >
        {/* Quick Stats */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{pendingUsers.length}</Text>
            <Text style={styles.statLabel}>Pending Requests</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{locationRequests.length}</Text>
            <Text style={styles.statLabel}>Location Changes</Text>
          </View>
        </View>

        {/* Admin Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Manage Directory Data</Text>

          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => router.push('/adminscreens/addward')}
            activeOpacity={0.75}
          >
            <View style={styles.actionIconWrap}>
              <Text style={styles.actionIcon}>➕</Text>
            </View>
            <View style={styles.actionBody}>
              <Text style={styles.actionText}>Add New Ward</Text>
              <Text style={styles.actionSub}>Create a new parish ward</Text>
            </View>
            <Text style={styles.actionArrow}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => router.push('/adminscreens/addunit')}
            activeOpacity={0.75}
          >
            <View style={styles.actionIconWrap}>
              <Text style={styles.actionIcon}>➕</Text>
            </View>
            <View style={styles.actionBody}>
              <Text style={styles.actionText}>Add New Unit</Text>
              <Text style={styles.actionSub}>Add a unit under an existing ward</Text>
            </View>
            <Text style={styles.actionArrow}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => router.push('/adminscreens/addfamily')}
            activeOpacity={0.75}
          >
            <View style={styles.actionIconWrap}>
              <Text style={styles.actionIcon}>👨‍👩‍👧</Text>
            </View>
            <View style={styles.actionBody}>
              <Text style={styles.actionText}>Add New Family</Text>
              <Text style={styles.actionSub}>Register a new parish family</Text>
            </View>
            <Text style={styles.actionArrow}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => router.push('/adminscreens/managedata')}
            activeOpacity={0.75}
          >
            <View style={styles.actionIconWrap}>
              <Text style={styles.actionIcon}>🗑️</Text>
            </View>
            <View style={styles.actionBody}>
              <Text style={styles.actionText}>Manage / Delete Data</Text>
              <Text style={styles.actionSub}>Edit or remove wards, units, and families</Text>
            </View>
            <Text style={styles.actionArrow}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => router.push('/adminscreens/manageofficials')}
            activeOpacity={0.75}
          >
            <View style={styles.actionIconWrap}>
              <Text style={styles.actionIcon}>👤</Text>
            </View>
            <View style={styles.actionBody}>
              <Text style={styles.actionText}>Manage Church Officials</Text>
              <Text style={styles.actionSub}>Add or update parish priests and executives</Text>
            </View>
            <Text style={styles.actionArrow}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => router.push('/adminscreens/managecontacts')}
            activeOpacity={0.75}
          >
            <View style={styles.actionIconWrap}>
              <Text style={styles.actionIcon}>📞</Text>
            </View>
            <View style={styles.actionBody}>
              <Text style={styles.actionText}>Manage Help Contacts</Text>
              <Text style={styles.actionSub}>Update support and emergency contacts</Text>
            </View>
            <Text style={styles.actionArrow}>›</Text>
          </TouchableOpacity>
        </View>

        {/* Parish Activities & Content Management */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Activities & Notices</Text>

          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => router.push('/adminscreens/addannouncement')}
            activeOpacity={0.75}
          >
            <View style={styles.actionIconWrap}>
              <Text style={styles.actionIcon}>📢</Text>
            </View>
            <View style={styles.actionBody}>
              <Text style={styles.actionText}>Post Announcement</Text>
              <Text style={styles.actionSub}>General notices and death announcements</Text>
            </View>
            <Text style={styles.actionArrow}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => router.push('/adminscreens/addevent')}
            activeOpacity={0.75}
          >
            <View style={styles.actionIconWrap}>
              <Text style={styles.actionIcon}>📅</Text>
            </View>
            <View style={styles.actionBody}>
              <Text style={styles.actionText}>Add Event</Text>
              <Text style={styles.actionSub}>Schedule parish meetings and celebrations</Text>
            </View>
            <Text style={styles.actionArrow}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => router.push('/adminscreens/addmasstiming')}
            activeOpacity={0.75}
          >
            <View style={styles.actionIconWrap}>
              <Text style={styles.actionIcon}>⏰</Text>
            </View>
            <View style={styles.actionBody}>
              <Text style={styles.actionText}>Mass Timings</Text>
              <Text style={styles.actionSub}>Configure daily and Sunday Holy Mass schedule</Text>
            </View>
            <Text style={styles.actionArrow}>›</Text>
          </TouchableOpacity>
        </View>

        {/* Pending Users */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Pending Access Requests</Text>

          {loading ? (
            <ActivityIndicator size="large" color="#1a4c8b" style={{ marginVertical: 20 }} />
          ) : pendingUsers.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>No pending requests</Text>
            </View>
          ) : (
            pendingUsers.map((user) => (
              <View key={user.id} style={styles.userCard}>
                <Text style={styles.userName}>{user.fullName}</Text>
                <Text style={styles.userDetail}>📧 {user.email}</Text>
                <Text style={styles.userDetail}>📞 {user.phone}</Text>
                <Text style={styles.userDetail}>👨‍👩‍👧 {user.familyName}</Text>
                <Text style={styles.userDetail}>📍 {user.wardName || 'Not specified'}</Text>
                <Text style={styles.userDetail}>🏘️ Unit: {user.unitName || 'Not specified'}</Text>

                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={[styles.approveBtn, processingUserId === user.id && { opacity: 0.6 }]}
                    onPress={() => handleApprove(user.id)}
                    disabled={processingUserId === user.id}
                    activeOpacity={0.75}
                  >
                    {processingUserId === user.id ? (
                      <ActivityIndicator size="small" color="white" />
                    ) : (
                      <Text style={styles.approveBtnText}>✓ Approve</Text>
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.rejectBtn, processingUserId === user.id && { opacity: 0.6 }]}
                    onPress={() => handleReject(user.id)}
                    disabled={processingUserId === user.id}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.rejectBtnText}>✕ Reject</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </View>

        {/* Ward / Unit Change Requests */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Ward / Unit Change Requests</Text>

          {loadingLocationRequests ? (
            <ActivityIndicator size="large" color="#1a4c8b" style={{ marginVertical: 20 }} />
          ) : locationRequests.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>No ward/unit change requests</Text>
            </View>
          ) : (
            locationRequests.map((request) => (
              <View key={request.id} style={styles.userCard}>
                <Text style={styles.userName}>{request.familyName}</Text>
                <Text style={styles.userDetail}>
                  📍 Current: {request.currentWardName} — {request.currentUnitName}
                </Text>
                <Text style={styles.userDetail}>
                  🔄 Requested: {request.requestedWardName} — {request.requestedUnitName}
                </Text>

                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={[styles.approveBtn, processingRequestId === request.id && { opacity: 0.6 }]}
                    onPress={() => handleApproveLocationRequest(request.id)}
                    disabled={processingRequestId === request.id}
                    activeOpacity={0.75}
                  >
                    {processingRequestId === request.id ? (
                      <ActivityIndicator size="small" color="white" />
                    ) : (
                      <Text style={styles.approveBtnText}>✓ Approve</Text>
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.rejectBtn, processingRequestId === request.id && { opacity: 0.6 }]}
                    onPress={() => handleRejectLocationRequest(request.id)}
                    disabled={processingRequestId === request.id}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.rejectBtnText}>✕ Reject</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f7fa',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#eef6ff',
  },
  header: {
    backgroundColor: '#1a4c8b',
    paddingBottom: 22,
    paddingHorizontal: 16,
    overflow: 'hidden',
  },
  headerImage: {
    resizeMode: 'cover',
    transform: [{ scale: 1.05 }],
  },
  headerOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(10, 25, 50, 0.55)',
  },
  headerNavRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  navButton: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  navButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '700',
  },
  adminBadge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  adminBadgeText: {
    color: '#e2edff',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  logoutButton: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: 'rgba(220, 53, 69, 0.85)',
  },
  logoutButtonText: {
    color: 'white',
    fontSize: 13,
    fontWeight: '700',
  },
  churchIdentityWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  churchTitle: {
    color: 'white',
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  churchSubtitle: {
    color: '#cce0ff',
    fontSize: 13,
    marginTop: 4,
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  scrollArea: {
    flex: 1,
    backgroundColor: '#090e1a',
  },
  scrollContent: {
    paddingTop: 12,
  },
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 12,
  },
  statCard: {
    backgroundColor: '#101a2e',
    paddingVertical: 16,
    paddingHorizontal: 14,
    borderRadius: 14,
    flex: 1,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1c2d4c',
  },
  statNumber: {
    fontSize: 28,
    fontWeight: '800',
    color: '#f0f4fc',
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94a7c6',
    marginTop: 4,
    textAlign: 'center',
  },
  section: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f0f4fc',
    marginBottom: 12,
    letterSpacing: 0.2,
  },
  emptyState: {
    backgroundColor: '#101a2e',
    padding: 24,
    borderRadius: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1c2d4c',
  },
  emptyText: {
    color: '#627694',
    fontSize: 14,
  },
  userCard: {
    backgroundColor: '#101a2e',
    padding: 16,
    borderRadius: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#1c2d4c',
  },
  userName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f0f4fc',
    marginBottom: 8,
  },
  userDetail: {
    fontSize: 13,
    color: '#94a7c6',
    marginBottom: 4,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  approveBtn: {
    flex: 1,
    backgroundColor: '#10b981',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  approveBtnText: {
    color: 'white',
    fontWeight: '700',
    fontSize: 13,
  },
  rejectBtn: {
    flex: 1,
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
    borderWidth: 1,
    borderColor: '#ef4444',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  rejectBtnText: {
    color: '#ef4444',
    fontWeight: '700',
    fontSize: 13,
  },
  actionCard: {
    backgroundColor: '#101a2e',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#1c2d4c',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  actionIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#16233d',
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionIcon: {
    fontSize: 18,
  },
  actionBody: {
    flex: 1,
  },
  actionText: {
    fontSize: 15,
    color: '#f0f4fc',
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  actionSub: {
    fontSize: 12,
    color: '#94a7c6',
    marginTop: 2,
  },
  actionArrow: {
    fontSize: 20,
    color: '#627694',
    fontWeight: '300',
  },
});
