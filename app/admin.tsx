import { useRouter } from 'expo-router';
import { signOut } from 'firebase/auth';
import { collection, doc, getDocs, query, updateDoc, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ImageBackground, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { auth, db } from '../firebaseConfig';

export default function AdminScreen() {
  const [pendingUsers, setPendingUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    fetchPendingUsers();
  }, []);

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
      await updateDoc(doc(db, 'users', userId), {
        status: 'approved'
      });
      setPendingUsers(prev => prev.filter(u => u.id !== userId));
      Alert.alert('Success', 'User approved successfully');
    } catch (error) {
      Alert.alert('Error', 'Failed to approve user');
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
        <Text style={styles.title}>Admin Dashboard</Text>
        <Text style={styles.subtitle}>Marth Mariam Forane Church</Text>
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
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
              <Text style={styles.userDetail}>🏠 {user.houseName || 'Not specified'}</Text>
              <Text style={styles.userDetail}>👨‍👩‍👧 {user.familyName}</Text>
              <Text style={styles.userDetail}>📍 {user.wardName || 'Not specified'}</Text>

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
    minHeight: 180,
    justifyContent: 'center',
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
  title: {
    color: 'white',
    fontSize: 24,
    fontWeight: 'bold',
  },
  subtitle: {
    color: '#cce0ff',
    fontSize: 14,
    marginTop: 4,
  },
  logoutBtn: {
    marginTop: 12,
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  logoutText: {
    color: 'white',
    fontSize: 14,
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