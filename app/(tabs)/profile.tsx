import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { EmailAuthProvider, reauthenticateWithCredential, signOut, updatePassword } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, query, updateDoc, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, ImageBackground, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { uploadImageToCloudinary } from '../../cloudinaryConfig';
import { auth, db } from '../../firebaseConfig';

export default function ProfileScreen() {
  const router = useRouter();
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editFamilyName, setEditFamilyName] = useState('');
  const [editHouseName, setEditHouseName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [savingDetails, setSavingDetails] = useState(false);
  const [familyDocId, setFamilyDocId] = useState('');
  const [familyMembers, setFamilyMembers] = useState<any[]>([]);
  const [loadingFamilyMembers, setLoadingFamilyMembers] = useState(false);
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [memberFormMode, setMemberFormMode] = useState<'add' | 'edit'>('add');
  const [memberFormIndex, setMemberFormIndex] = useState<number | null>(null);
  const [memberForm, setMemberForm] = useState({
    fullName: '',
    baptismName: '',
    role: '',
    occupation: '',
    dob: '',
    marriageDate: '',
  });
  const [savingMember, setSavingMember] = useState(false);
  const [imgLoading, setImgLoading] = useState(true);
  const roles = ['Father', 'Mother', 'Son', 'Daughter', 'Grandfather', 'Grandmother', 'Other'];

  useEffect(() => {
    fetchUserData();
  }, []);

  async function fetchUserData() {
    try {
      const user = auth.currentUser;
      if (!user) return;
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (userDoc.exists()) {
        const data = userDoc.data();
        setUserData(data);
        setEditFamilyName(data.familyName || '');
        setEditHouseName(data.houseName || '');
        setEditPhone(data.phone || '');
        await loadFamilyByUserDetails(data.familyName || '', data.houseName || '');
      } else {
        setUserData({
          fullName: 'Admin',
          familyName: 'Parish Admin',
          houseName: 'Marth Mariam Church',
          wardName: '',
          email: user.email,
          photoUrl: '',
        });
      }
    } catch (error) {
      console.log('Error:', error);
    } finally {
      setLoading(false);
    }
  }

  async function findFamilyDoc(familyName: string, houseName: string) {
    try {
      const q = query(
        collection(db, 'families'),
        where('familyName', '==', familyName),
        where('houseName', '==', houseName)
      );
      const snapshot = await getDocs(q);
      if (!snapshot.empty) {
        return snapshot.docs[0].id;
      }

      const allSnapshot = await getDocs(collection(db, 'families'));
      for (const docSnap of allSnapshot.docs) {
        const data = docSnap.data();
        if (
          (data.familyName || '').toLowerCase() === familyName.toLowerCase() &&
          (data.houseName || '').toLowerCase() === houseName.toLowerCase()
        ) {
          return docSnap.id;
        }
      }
      return '';
    } catch (error) {
      console.log('Error finding family:', error);
      return '';
    }
  }

  async function loadFamilyMembers(docId: string) {
    try {
      const familyDoc = await getDoc(doc(db, 'families', docId));
      if (familyDoc.exists()) {
        const data = familyDoc.data();
        setFamilyMembers(data.members || []);
      }
    } catch (error) {
      console.log('Error loading family members:', error);
    }
  }

  async function loadFamilyByUserDetails(familyName: string, houseName: string) {
    if (!familyName || !houseName) {
      return;
    }
    setLoadingFamilyMembers(true);
    try {
      const docId = await findFamilyDoc(familyName, houseName);
      if (docId) {
        setFamilyDocId(docId);
        await loadFamilyMembers(docId);
      }
    } finally {
      setLoadingFamilyMembers(false);
    }
  }

  async function handleChangePhoto() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Please allow access to photos');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled) {
      setUploadingPhoto(true);
      try {
        const photoUrl = await uploadImageToCloudinary(result.assets[0].uri);
        const user = auth.currentUser;
        if (!user) return;
        await updateDoc(doc(db, 'users', user.uid), { photoUrl });
        if (familyDocId) {
          await updateDoc(doc(db, 'families', familyDocId), { photoUrl });
        }
        setUserData((prev: any) => ({ ...prev, photoUrl }));
        Alert.alert('Success', 'Profile photo updated');
      } catch (error) {
        Alert.alert('Error', 'Failed to upload photo');
      } finally {
        setUploadingPhoto(false);
      }
    }
  }

  async function handleSaveDetails() {
    if (!editFamilyName || !editHouseName) {
      Alert.alert('Error', 'Family name and house name are required');
      return;
    }
    setSavingDetails(true);
    try {
      const user = auth.currentUser;
      if (!user) return;
      await updateDoc(doc(db, 'users', user.uid), {
        familyName: editFamilyName,
        houseName: editHouseName,
        phone: editPhone,
      });

      let familyId = familyDocId;
      if (familyId) {
        await updateDoc(doc(db, 'families', familyId), {
          familyName: editFamilyName,
          houseName: editHouseName,
          phone1: editPhone,
        });
      } else {
        familyId = await findFamilyDoc(editFamilyName, editHouseName);
        if (familyId) {
          setFamilyDocId(familyId);
          await loadFamilyMembers(familyId);
        }
      }

      setUserData((prev: any) => ({
        ...prev,
        familyName: editFamilyName,
        houseName: editHouseName,
        phone: editPhone,
      }));
      await loadFamilyByUserDetails(editFamilyName, editHouseName);
      setShowEditModal(false);
      Alert.alert('Success', 'Details updated successfully');
    } catch (error) {
      Alert.alert('Error', 'Failed to update details');
    } finally {
      setSavingDetails(false);
    }
  }

  function openMemberForm(mode: 'add' | 'edit', index?: number) {
    setMemberFormMode(mode);
    if (mode === 'edit' && typeof index === 'number') {
      const member = familyMembers[index];
      setMemberFormIndex(index);
      setMemberForm({
        fullName: member.fullName || '',
        baptismName: member.baptismName || '',
        role: member.role || '',
        occupation: member.occupation || '',
        dob: member.dob || '',
        marriageDate: member.marriageDate || '',
      });
    } else {
      setMemberFormIndex(null);
      setMemberForm({
        fullName: '',
        baptismName: '',
        role: '',
        occupation: '',
        dob: '',
        marriageDate: '',
      });
    }
    setShowMemberModal(true);
  }

  async function saveMember() {
    if (!memberForm.fullName.trim()) {
      Alert.alert('Error', 'Please enter member full name');
      return;
    }
    if (!familyDocId) {
      Alert.alert('Error', 'Unable to locate family record');
      return;
    }
    setSavingMember(true);
    try {
      const updatedMembers = [...familyMembers];
      const newMember = {
        ...memberForm,
      };
      if (memberFormMode === 'edit' && memberFormIndex !== null) {
        updatedMembers[memberFormIndex] = newMember;
      } else {
        updatedMembers.push(newMember);
      }
      await updateDoc(doc(db, 'families', familyDocId), {
        members: updatedMembers,
        memberCount: updatedMembers.length,
      });
      setFamilyMembers(updatedMembers);
      setShowMemberModal(false);
      Alert.alert('Success', `Family member ${memberFormMode === 'edit' ? 'updated' : 'added'} successfully`);
    } catch (error) {
      console.log('Error saving member:', error);
      Alert.alert('Error', 'Failed to save member information');
    } finally {
      setSavingMember(false);
    }
  }

  async function deleteMember(index: number) {
    if (!familyDocId) {
      Alert.alert('Error', 'Unable to locate family record');
      return;
    }
    Alert.alert('Confirm Delete', 'Are you sure you want to remove this family member?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const updatedMembers = familyMembers.filter((_, i) => i !== index);
            await updateDoc(doc(db, 'families', familyDocId), {
              members: updatedMembers,
              memberCount: updatedMembers.length,
            });
            setFamilyMembers(updatedMembers);
            Alert.alert('Success', 'Family member deleted successfully');
          } catch (error) {
            console.log('Error deleting member:', error);
            Alert.alert('Error', 'Failed to delete member');
          }
        },
      },
    ]);
  }

  async function handleChangePassword() {
    if (!currentPassword || !newPassword || !confirmPassword) {
      Alert.alert('Error', 'Please fill all fields');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Error', 'New passwords do not match');
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters');
      return;
    }
    setChangingPassword(true);
    try {
      const user = auth.currentUser;
      if (!user || !user.email) return;
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, credential);
      await updatePassword(user, newPassword);
      setShowPasswordModal(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      Alert.alert('Success', 'Password changed successfully');
    } catch (error: any) {
      if (error.code === 'auth/wrong-password') {
        Alert.alert('Error', 'Current password is incorrect');
      } else {
        Alert.alert('Error', 'Failed to change password. Please try again.');
      }
    } finally {
      setChangingPassword(false);
    }
  }

  async function handleLogout() {
    try {
      await signOut(auth);
      router.replace('/login');
    } catch (error) {
      console.log('Logout error:', error);
    }
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1a4c8b" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>

      <ImageBackground
        source={require('../../assets/images/header.png')}
        style={styles.header}
        imageStyle={styles.headerImage}
        onLoadStart={() => setImgLoading(true)}
        onLoadEnd={() => setImgLoading(false)}
      >
        <View style={styles.headerOverlay} />
        {imgLoading && (
          <ActivityIndicator color="#ffffff" style={StyleSheet.absoluteFill as any} />
        )}
        <TouchableOpacity onPress={handleChangePhoto} disabled={uploadingPhoto}>
          {uploadingPhoto ? (
            <View style={styles.photoPlaceholder}>
              <ActivityIndicator color="white" />
            </View>
          ) : userData?.photoUrl ? (
            <Image source={{ uri: userData.photoUrl }} style={styles.photo} />
          ) : (
            <View style={styles.photoPlaceholder}>
              <Text style={styles.photoEmoji}>👤</Text>
            </View>
          )}
          <View style={styles.cameraIcon}>
            <Text style={styles.cameraIconText}>📷</Text>
          </View>
        </TouchableOpacity>
        <Text style={styles.name}>{userData?.fullName || 'User'}</Text>
        <Text style={styles.family}>
          {userData?.houseName}{userData?.wardName ? ` — ${userData.wardName}` : ''}
        </Text>
        <Text style={styles.email}>{userData?.email || ''}</Text>
      </ImageBackground>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>My Details</Text>
        <View style={styles.detailCard}>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Full Name</Text>
            <Text style={styles.detailValue}>{userData?.fullName || '-'}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Family Name</Text>
            <Text style={styles.detailValue}>{userData?.familyName || '-'}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>House Name</Text>
            <Text style={styles.detailValue}>{userData?.houseName || '-'}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Ward</Text>
            <Text style={styles.detailValue}>{userData?.wardName || '-'}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Phone</Text>
            <Text style={styles.detailValue}>{userData?.phone || '-'}</Text>
          </View>
          <View style={[styles.detailRow, { borderBottomWidth: 0 }]}>
            <Text style={styles.detailLabel}>Email</Text>
            <Text style={styles.detailValue}>{userData?.email || '-'}</Text>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Account</Text>
        <TouchableOpacity style={styles.option} onPress={handleChangePhoto} disabled={uploadingPhoto}>
          <Text style={styles.optionIcon}>🖼️</Text>
          <Text style={styles.optionText}>Change Family Photo</Text>
          {uploadingPhoto ? <ActivityIndicator size="small" color="#1a4c8b" /> : <Text style={styles.arrow}>›</Text>}
        </TouchableOpacity>
        <TouchableOpacity style={styles.option} onPress={() => setShowEditModal(true)}>
          <Text style={styles.optionIcon}>✏️</Text>
          <Text style={styles.optionText}>Edit Family Details</Text>
          <Text style={styles.arrow}>›</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.option} onPress={() => setShowPasswordModal(true)}>
          <Text style={styles.optionIcon}>🔑</Text>
          <Text style={styles.optionText}>Change Password</Text>
          <Text style={styles.arrow}>›</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.option} onPress={() => router.push('/help')}>
          <Text style={styles.optionIcon}>🆘</Text>
          <Text style={styles.optionText}>Need Help</Text>
          <Text style={styles.arrow}>›</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>
      </View>

      <Modal visible={showEditModal} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setShowEditModal(false)}>
              <Text style={styles.modalCancel}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Edit Family Details</Text>
            <TouchableOpacity onPress={handleSaveDetails} disabled={savingDetails}>
              {savingDetails ? <ActivityIndicator size="small" color="#1a4c8b" /> : <Text style={styles.modalSave}>Save</Text>}
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.modalContent}>
            <Text style={styles.modalLabel}>Family Name</Text>
            <TextInput style={styles.modalInput} value={editFamilyName} onChangeText={setEditFamilyName} placeholder="Family Name" />
            <Text style={styles.modalLabel}>House Name</Text>
            <TextInput style={styles.modalInput} value={editHouseName} onChangeText={setEditHouseName} placeholder="House Name" />
            <Text style={styles.modalLabel}>Phone Number</Text>
            <TextInput style={styles.modalInput} value={editPhone} onChangeText={setEditPhone} placeholder="Phone Number" keyboardType="phone-pad" />

            <View style={styles.memberSection}>
              <View style={styles.memberHeaderRow}>
                <Text style={styles.memberSectionTitle}>Family Members</Text>
                <TouchableOpacity style={styles.addMemberButton} onPress={() => openMemberForm('add')}>
                  <Text style={styles.addMemberText}>+ Add</Text>
                </TouchableOpacity>
              </View>
              {loadingFamilyMembers ? (
                <ActivityIndicator color="#1a4c8b" style={styles.memberLoading} />
              ) : familyMembers.length === 0 ? (
                <Text style={styles.noMembersText}>No family members found yet.</Text>
              ) : (
                familyMembers.map((member, index) => (
                  <View key={`${member.fullName}-${index}`} style={styles.memberRow}>
                    <View style={styles.memberInfo}>
                      <Text style={styles.memberName}>{member.fullName}</Text>
                      <Text style={styles.memberSubText}>{member.role || 'Role not set'}</Text>
                    </View>
                    <View style={styles.memberActions}>
                      <TouchableOpacity onPress={() => openMemberForm('edit', index)}>
                        <Text style={styles.memberActionText}>Edit</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => deleteMember(index)}>
                        <Text style={[styles.memberActionText, styles.deleteText]}>Delete</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}
            </View>
          </ScrollView>
        </View>
      </Modal>

      <Modal visible={showMemberModal} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setShowMemberModal(false)}>
              <Text style={styles.modalCancel}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>{memberFormMode === 'edit' ? 'Edit Member' : 'Add Member'}</Text>
            <TouchableOpacity onPress={saveMember} disabled={savingMember}>
              {savingMember ? <ActivityIndicator size="small" color="#1a4c8b" /> : <Text style={styles.modalSave}>Save</Text>}
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.modalContent}>
            <Text style={styles.modalLabel}>Full Name</Text>
            <TextInput style={styles.modalInput} value={memberForm.fullName} onChangeText={(value) => setMemberForm((prev) => ({ ...prev, fullName: value }))} placeholder="Full Name" />
            <Text style={styles.modalLabel}>Baptism Name</Text>
            <TextInput style={styles.modalInput} value={memberForm.baptismName} onChangeText={(value) => setMemberForm((prev) => ({ ...prev, baptismName: value }))} placeholder="Baptism Name" />
            <Text style={styles.modalLabel}>Role</Text>
            <TextInput style={styles.modalInput} value={memberForm.role} onChangeText={(value) => setMemberForm((prev) => ({ ...prev, role: value }))} placeholder="Role" />
            <Text style={styles.modalLabel}>Occupation</Text>
            <TextInput style={styles.modalInput} value={memberForm.occupation} onChangeText={(value) => setMemberForm((prev) => ({ ...prev, occupation: value }))} placeholder="Occupation" />
            <Text style={styles.modalLabel}>Date of Birth</Text>
            <TextInput style={styles.modalInput} value={memberForm.dob} onChangeText={(value) => setMemberForm((prev) => ({ ...prev, dob: value }))} placeholder="DOB" />
            <Text style={styles.modalLabel}>Marriage Date</Text>
            <TextInput style={styles.modalInput} value={memberForm.marriageDate} onChangeText={(value) => setMemberForm((prev) => ({ ...prev, marriageDate: value }))} placeholder="Marriage Date" />
          </ScrollView>
        </View>
      </Modal>

      <Modal visible={showPasswordModal} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => { setShowPasswordModal(false); setCurrentPassword(''); setNewPassword(''); setConfirmPassword(''); }}>
              <Text style={styles.modalCancel}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Change Password</Text>
            <TouchableOpacity onPress={handleChangePassword} disabled={changingPassword}>
              {changingPassword ? <ActivityIndicator size="small" color="#1a4c8b" /> : <Text style={styles.modalSave}>Save</Text>}
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.modalContent}>
            <Text style={styles.modalLabel}>Current Password</Text>
            <TextInput style={styles.modalInput} value={currentPassword} onChangeText={setCurrentPassword} placeholder="Enter current password" secureTextEntry />
            <Text style={styles.modalLabel}>New Password</Text>
            <TextInput style={styles.modalInput} value={newPassword} onChangeText={setNewPassword} placeholder="Enter new password (min 6 chars)" secureTextEntry />
            <Text style={styles.modalLabel}>Confirm New Password</Text>
            <TextInput style={styles.modalInput} value={confirmPassword} onChangeText={setConfirmPassword} placeholder="Confirm new password" secureTextEntry />
          </ScrollView>
        </View>
      </Modal>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  container: { flex: 1, backgroundColor: '#eef6ff' },
  header: { backgroundColor: '#1a4c8b', paddingTop: 60, paddingBottom: 30, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', minHeight: 220 },
  headerImage: { resizeMode: 'cover' },
  headerOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0, 0, 0, 0.35)' },
  photo: { width: 90, height: 90, borderRadius: 45, borderWidth: 3, borderColor: 'white', marginBottom: 12 },
  photoPlaceholder: { width: 90, height: 90, borderRadius: 45, backgroundColor: '#2e6db4', justifyContent: 'center', alignItems: 'center', borderWidth: 3, borderColor: 'white', marginBottom: 12 },
  photoEmoji: { fontSize: 40 },
  cameraIcon: { position: 'absolute', bottom: 12, right: -5, backgroundColor: 'white', borderRadius: 12, padding: 2 },
  cameraIconText: { fontSize: 16 },
  name: { color: 'white', fontSize: 20, fontWeight: 'bold' },
  family: { color: '#cce0ff', fontSize: 13, marginTop: 4 },
  email: { color: '#cce0ff', fontSize: 12, marginTop: 2 },
  section: { margin: 15 },
  sectionTitle: { fontSize: 13, fontWeight: 'bold', color: '#888', marginBottom: 8, textTransform: 'uppercase' },
  detailCard: { backgroundColor: 'white', borderRadius: 10, padding: 15, elevation: 2, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  detailLabel: { fontSize: 13, color: '#888', fontWeight: '600' },
  detailValue: { fontSize: 13, color: '#333', flex: 1, textAlign: 'right' },
  option: { backgroundColor: 'white', padding: 16, borderRadius: 10, flexDirection: 'row', alignItems: 'center', marginBottom: 8, elevation: 1, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 3 },
  optionIcon: { fontSize: 20, marginRight: 12 },
  optionText: { fontSize: 15, color: '#333', flex: 1 },
  arrow: { fontSize: 20, color: '#aaa' },
  logoutButton: { backgroundColor: '#ff3b30', padding: 16, borderRadius: 10, alignItems: 'center' },
  logoutText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
  modalContainer: { flex: 1, backgroundColor: '#eef6ff' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#eee', paddingTop: 50 },
  modalTitle: { fontSize: 17, fontWeight: 'bold', color: '#1a4c8b' },
  modalCancel: { fontSize: 16, color: '#888' },
  modalSave: { fontSize: 16, color: '#1a4c8b', fontWeight: 'bold' },
  modalContent: { padding: 20 },
  modalLabel: { fontSize: 13, fontWeight: '600', color: '#555', marginBottom: 5, marginTop: 15 },
  modalInput: { backgroundColor: 'white', borderRadius: 10, padding: 14, fontSize: 15, borderWidth: 1, borderColor: '#e8ecf4', color: '#333' },
  memberSection: { marginTop: 20 },
  memberHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  memberSectionTitle: { fontSize: 15, fontWeight: 'bold', color: '#333' },
  addMemberButton: { paddingHorizontal: 12, paddingVertical: 6, backgroundColor: '#1a4c8b', borderRadius: 8 },
  addMemberText: { color: 'white', fontSize: 13, fontWeight: '600' },
  memberLoading: { marginVertical: 12 },
  noMembersText: { marginTop: 12, color: '#666', fontSize: 13 },
  memberRow: { marginTop: 12, backgroundColor: 'white', borderRadius: 10, padding: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: '#e8ecf4' },
  memberInfo: { flex: 1, paddingRight: 8 },
  memberName: { fontSize: 14, fontWeight: '700', color: '#333' },
  memberSubText: { fontSize: 12, color: '#666', marginTop: 2 },
  memberActions: { flexDirection: 'row', alignItems: 'center' },
  memberActionText: { fontSize: 13, color: '#1a4c8b', marginLeft: 10 },
  deleteText: { color: '#ff3b30' },
});