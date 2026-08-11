import { useRouter } from 'expo-router';
import { signOut } from 'firebase/auth';
import { addDoc, collection, doc, getDoc, getDocs, query, updateDoc, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ImageBackground, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { auth, db } from '../firebaseConfig';

export default function AdminScreen() {
  const [pendingUsers, setPendingUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [locationRequests, setLocationRequests] = useState<any[]>([]);
const [loadingLocationRequests, setLoadingLocationRequests] = useState(true);
  const router = useRouter();

  useEffect(() => {
    fetchPendingUsers();
    fetchLocationRequests();
  }, []);

  async function fetchLocationRequests() {
  try {
    const q = query(
      collection(db, 'wardUnitChangeRequests'),
      where('status', '==', 'pending')
    );

    const snapshot = await getDocs(q);

    const requests = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    setLocationRequests(requests);

  } catch (error) {
    console.log('❌ ERROR LOADING LOCATION REQUESTS:', error);
    Alert.alert('Error', 'Failed to load ward/unit change requests');
  } finally {
    setLoadingLocationRequests(false);
  }
}

  async function fetchPendingUsers() {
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
      setPendingUsers(users);
    } catch (error) {
      Alert.alert('Error', 'Failed to load pending users');
    } finally {
      setLoading(false);
    }
  }

async function handleApprove(userId: string) {
  try {
    console.log('========== APPROVING USER ==========');

    // Get the user's registration data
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

    // Make sure registration contains the required information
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

    // ------------------------------------------------
    // 1. Check if this family already exists
    // ------------------------------------------------

    const familyQuery = query(
      collection(db, 'families'),
      where('familyName', '==', userData.familyName),
      where('wardId', '==', userData.wardId),
      where('unitId', '==', userData.unitId)
    );

    const familySnapshot = await getDocs(familyQuery);

    let familyId: string;

    if (!familySnapshot.empty) {

      // ----------------------------------------------
      // EXISTING FAMILY
      // ----------------------------------------------

      const existingFamily = familySnapshot.docs[0];

      familyId = existingFamily.id;

      console.log('✅ EXISTING FAMILY FOUND');
      console.log('Family ID:', familyId);

    } else {

      // ----------------------------------------------
      // NEW FAMILY
      // ----------------------------------------------

      const familyRef = await addDoc(
        collection(db, 'families'),
        {
          familyName: userData.familyName,

          wardId: userData.wardId,
          wardName: userData.wardName || '',

          unitId: userData.unitId,
          unitName: userData.unitName || '',

          phone1: userData.phone || '',
          phone2: '',
          email: userData.email || '',

          photoUrl: '',

          memberCount: 0,

          status: 'active',

          createdAt: new Date().toISOString(),
        }
      );

      familyId = familyRef.id;

      console.log('✅ NEW FAMILY CREATED');
      console.log('Family ID:', familyId);
    }

    // ------------------------------------------------
    // 2. Create the registering person as a member
    // ------------------------------------------------

    const memberRef = await addDoc(
      collection(db, 'members'),
      {
        familyId: familyId,

        fullName: userData.fullName,

        baptismName: '',
        role: 'Other',
        occupation: '',
        dob: '',
        marriageDate: '',

        createdAt: new Date().toISOString(),
      }
    );

    console.log('✅ MEMBER CREATED');
    console.log('Member ID:', memberRef.id);

    // ------------------------------------------------
    // 3. Update family member count
    // ------------------------------------------------

    const familyRef = doc(db, 'families', familyId);

    const existingFamilyData = familySnapshot.empty
      ? null
      : familySnapshot.docs[0].data();

    const currentMemberCount =
      existingFamilyData?.memberCount || 0;

    await updateDoc(familyRef, {
      memberCount: currentMemberCount + 1,
    });

    // ------------------------------------------------
    // 4. Approve the user and connect them to family
    // ------------------------------------------------

  await updateDoc(userRef, {
  status: 'approved',

  // Family relationship
  familyId: familyId,

  // Location relationship
  wardId: userData.wardId,
  wardName: userData.wardName || '',

  unitId: userData.unitId,
  unitName: userData.unitName || '',
});
    // Remove request from pending list
    setPendingUsers(prev =>
      prev.filter(user => user.id !== userId)
    );

    console.log('✅ USER APPROVED');
    console.log('Family ID:', familyId);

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
  }
}

  async function handleReject(userId: string) {
    Alert.alert(
      'Reject User',
      'Are you sure you want to reject this request?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reject',
          style: 'destructive',
          onPress: async () => {
            try {
              await updateDoc(doc(db, 'users', userId), {
                status: 'rejected'
              });
              setPendingUsers(prev => prev.filter(u => u.id !== userId));
              Alert.alert('Done', 'User rejected');
            } catch (error) {
              Alert.alert('Error', 'Failed to reject user');
            }
          }
        }
      ]
    );
  }

  async function handleApproveLocationRequest(requestId: string) {
  try {
    console.log('========== APPROVING LOCATION CHANGE ==========');

    const requestRef = doc(
      db,
      'wardUnitChangeRequests',
      requestId
    );

    const requestSnapshot = await getDoc(requestRef);

    if (!requestSnapshot.exists()) {
      Alert.alert('Error', 'Location request not found');
      return;
    }

    const requestData = requestSnapshot.data();

    console.log('Family:', requestData.familyName);
    console.log('Current Ward:', requestData.currentWardName);
    console.log('Current Unit:', requestData.currentUnitName);
    console.log('Requested Ward:', requestData.requestedWardName);
    console.log('Requested Unit:', requestData.requestedUnitName);

    // -----------------------------------------
    // 1. Update FAMILY
    // -----------------------------------------

    await updateDoc(
      doc(db, 'families', requestData.familyId),
      {
        wardId: requestData.requestedWardId,
        wardName: requestData.requestedWardName,

        unitId: requestData.requestedUnitId,
        unitName: requestData.requestedUnitName,
      }
    );

    // -----------------------------------------
    // 2. Update USER
    // -----------------------------------------

    await updateDoc(
      doc(db, 'users', requestData.userId),
      {
        wardId: requestData.requestedWardId,
        wardName: requestData.requestedWardName,

        unitId: requestData.requestedUnitId,
        unitName: requestData.requestedUnitName,
      }
    );

    // -----------------------------------------
    // 3. Mark request approved
    // -----------------------------------------

    await updateDoc(requestRef, {
      status: 'approved',
      approvedAt: new Date().toISOString(),
    });

    // Remove from UI
    setLocationRequests(prev =>
      prev.filter(request => request.id !== requestId)
    );

    Alert.alert(
      'Success',
      `${requestData.familyName} has been moved to ${requestData.requestedWardName} - ${requestData.requestedUnitName}.`
    );

  } catch (error) {
    console.log('❌ LOCATION APPROVAL ERROR:', error);

    Alert.alert(
      'Error',
      'Failed to approve ward/unit change.'
    );
  }
}

async function handleRejectLocationRequest(requestId: string) {
  Alert.alert(
    'Reject Request',
    'Are you sure you want to reject this ward/unit change?',
    [
      {
        text: 'Cancel',
        style: 'cancel',
      },
      {
        text: 'Reject',
        style: 'destructive',

        onPress: async () => {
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

            Alert.alert(
              'Done',
              'Ward/unit change request rejected.'
            );

          } catch (error) {
            console.log(
              '❌ LOCATION REJECTION ERROR:',
              error
            );

            Alert.alert(
              'Error',
              'Failed to reject request.'
            );
          }
        },
      },
    ]
  );
}

  async function handleLogout() {
    await signOut(auth);
    router.replace('/login');
  }

  return (
    <ScrollView style={styles.container}>

      {/* Header */}
      <ImageBackground
        source={require('../assets/images/header.png')}
        style={styles.header}
        imageStyle={styles.headerImage}
      >
        <View style={styles.headerOverlay} />
        <View style={styles.headerContent}>
          <Text style={styles.title}>Admin Dashboard</Text>
          <Text style={styles.subtitle}>Marth Mariam Forane Church</Text>
          
        </View>
      </ImageBackground>

      {/* Quick Stats */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{pendingUsers.length}</Text>
          <Text style={styles.statLabel}>Pending Requests</Text>
        </View>
      </View>

      {/* Admin Actions */}
<View style={styles.section}>
  <Text style={styles.sectionTitle}>Manage Data</Text>
 
    <TouchableOpacity
      style={styles.logoutButton}
      onPress={handleLogout}
    >
      <Text style={styles.logoutText}>Logout</Text>
    </TouchableOpacity>

  <TouchableOpacity
    style={styles.actionCard}
    onPress={() => router.push('/adminscreens/addward')}
  >
    <Text style={styles.actionText}>➕ Add New Ward</Text>
  </TouchableOpacity>

  <TouchableOpacity
    style={styles.actionCard}
    onPress={() => router.push('/adminscreens/addunit')}
  >
    <Text style={styles.actionText}>➕ Add New Unit</Text>
  </TouchableOpacity>

<TouchableOpacity
    style={styles.actionCard}
    onPress={() => router.push('/adminscreens/addfamily')}
  >
    <Text style={styles.actionText}>➕ Add New Family</Text>
  </TouchableOpacity>

  <TouchableOpacity
    style={styles.actionCard}
    onPress={() => router.push('/adminscreens/managedata')}
  >
    <Text style={styles.actionText}>🗑️ Manage / Delete Data</Text>
  </TouchableOpacity>
<TouchableOpacity
  style={styles.actionCard}
  onPress={() => router.push('/adminscreens/manageofficials')}
>
  <Text style={styles.actionText}>👤 Manage Church Officials</Text>
</TouchableOpacity>
<TouchableOpacity
  style={styles.actionCard}
  onPress={() => router.push('/adminscreens/managecontacts')}
>
  <Text style={styles.actionText}>📞 Manage Help Contacts</Text>
</TouchableOpacity>


 </View>


      {/* Pending Users */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Pending Access Requests</Text>

        {loading ? (
          <ActivityIndicator size="large" color="#1a4c8b" />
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
                  style={styles.approveBtn}
                  onPress={() => handleApprove(user.id)}
                >
                  <Text style={styles.approveBtnText}>✓ Approve</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.rejectBtn}
                  onPress={() => handleReject(user.id)}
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
        <Text style={styles.sectionTitle}>
          Ward / Unit Change Requests
        </Text>

        {loadingLocationRequests ? (
          <ActivityIndicator
            size="large"
            color="#1a4c8b"
          />
        ) : locationRequests.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>
              No ward/unit change requests
            </Text>
          </View>
        ) : (
          locationRequests.map((request) => (
            <View
              key={request.id}
              style={styles.userCard}
            >
              <Text style={styles.userName}>
                {request.familyName}
              </Text>

              <Text style={styles.userDetail}>
                📍 Current: {request.currentWardName} — {request.currentUnitName}
              </Text>

              <Text style={styles.userDetail}>
                🔄 Requested: {request.requestedWardName} — {request.requestedUnitName}
              </Text>

              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={styles.approveBtn}
                  onPress={() =>
                    handleApproveLocationRequest(request.id)
                  }
                >
                  <Text style={styles.approveBtnText}>
                    ✓ Approve
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.rejectBtn}
                  onPress={() =>
                    handleRejectLocationRequest(request.id)
                  }
                >
                  <Text style={styles.rejectBtnText}>
                    ✕ Reject
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </View>


    </ScrollView>
  );
}



const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#eef6ff',
  },
  header: {
    backgroundColor: '#1a4c8b',
    paddingTop: 120,
    paddingBottom: 35,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 325,
    overflow: 'hidden',
  },
  headerImage: {
    resizeMode: 'cover',
    transform: [{ scale: 1.05 }],
  },
  headerOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
  },
  headerContent: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 55,
  },

  title: {
    color: 'white',
    fontSize: 30,
    fontWeight: 'bold',
    textAlign: 'center',
  },

  subtitle: {
    color: 'white',
    fontSize: 20,
    marginTop: 6,
    textAlign: 'center',
  },
  logoutButton: {
  position: 'absolute',
  top: 55,
  right: 20,
  paddingHorizontal: 18,
  paddingVertical: 10,
  borderRadius: 22,
  backgroundColor: 'rgba(255, 255, 255, 0.25)',
  borderWidth: 1,
  borderColor: 'rgba(255, 255, 255, 0.35)',
},

logoutText: {
  color: 'white',
  fontSize: 16,
  fontWeight: '600',
},
  statsRow: {
    flexDirection: 'row',
    padding: 15,
    gap: 10,
  },
  statCard: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 10,
    flex: 1,
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  statNumber: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#1a4c8b',
  },
  statLabel: {
    fontSize: 13,
    color: '#888',
    marginTop: 4,
  },
  section: {
    padding: 15,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1a4c8b',
    marginBottom: 12,
  },
  emptyState: {
    backgroundColor: 'white',
    padding: 30,
    borderRadius: 10,
    alignItems: 'center',
  },
  emptyText: {
    color: '#888',
    fontSize: 15,
  },
  userCard: {
    backgroundColor: 'white',
    padding: 18,
    borderRadius: 10,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  userName: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#1a4c8b',
    marginBottom: 8,
  },
  userDetail: {
    fontSize: 13,
    color: '#555',
    marginBottom: 4,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  approveBtn: {
    flex: 1,
    backgroundColor: '#28a745',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  approveBtnText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 14,
  },
  rejectBtn: {
    flex: 1,
    backgroundColor: '#dc3545',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  rejectBtnText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 14,
  },
  actionCard: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 10,
    marginBottom: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  actionText: {
    fontSize: 16,
    color: '#1a4c8b',
    fontWeight: '600',
  },
});