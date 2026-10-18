import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { EmailAuthProvider, reauthenticateWithCredential, signOut, updatePassword } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, Image,
  ImageBackground,
  Modal, ScrollView,
  StyleSheet, Text, TextInput, TouchableOpacity, View
} from 'react-native';
import { uploadImageToCloudinary } from '../../cloudinaryConfig';
import { auth, db } from '../../firebaseConfig';
import { useIsAdmin } from '../../hooks/useIsAdmin';

// ─── Types ────────────────────────────────────
interface FamilyMember {
  id: string;
  fullName: string;
  baptismName: string;
  role: string;
  occupation: string;
  dob: string;
  marriageDate: string;
  profilePhoto: string;
}

interface FamilyData {
  id: string;
  familyName: string;
  phone1: string;
  phone2: string;
  email: string;
  wardName: string;
  unitName: string;
  photoUrl: string;
  memberCount: number;
  members: FamilyMember[];
}

const ROLES = ['Father', 'Mother', 'Son', 'Daughter', 'Grandfather', 'Grandmother', 'Other'];

const EMPTY_MEMBER: FamilyMember = {
    id: '',
  fullName: '', baptismName: '', role: '',
  occupation: '', dob: '', marriageDate: '', profilePhoto: '',
};

// ─── Main Component ───────────────────────────
export default function ProfileScreen() {
  const router = useRouter();
  const { isAdmin } = useIsAdmin();

  // User state
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Family state
  const [familyData, setFamilyData] = useState<FamilyData | null>(null);
  const [familyDocId, setFamilyDocId] = useState('');
  const [loadingFamily, setLoadingFamily] = useState(false);

  // Photo upload
  const [uploadingFamilyPhoto, setUploadingFamilyPhoto] = useState(false);

  // Edit family modal
  const [showEditModal, setShowEditModal] = useState(false);
  const [editFamilyName, setEditFamilyName] = useState('');

  const [editPhone1, setEditPhone1] = useState('');
  const [editPhone2, setEditPhone2] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [savingDetails, setSavingDetails] = useState(false);

  // Member modal
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [memberMode, setMemberMode] = useState<'add' | 'edit'>('add');
  const [memberIndex, setMemberIndex] = useState<number | null>(null);
  const [memberForm, setMemberForm] = useState<FamilyMember>(EMPTY_MEMBER);
  const [savingMember, setSavingMember] = useState(false);
  const [uploadingMemberPhoto, setUploadingMemberPhoto] = useState(false);

  // Expanded member cards
  const [expandedMember, setExpandedMember] = useState<number | null>(null);

  // Password modal
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  // Ward / Unit change request
const [showLocationModal, setShowLocationModal] = useState(false);
const [wards, setWards] = useState<any[]>([]);
const [units, setUnits] = useState<any[]>([]);
const [selectedWardId, setSelectedWardId] = useState('');
const [selectedWardName, setSelectedWardName] = useState('');
const [selectedUnitId, setSelectedUnitId] = useState('');
const [selectedUnitName, setSelectedUnitName] = useState('');
const [loadingWards, setLoadingWards] = useState(false);
const [loadingUnits, setLoadingUnits] = useState(false);
const [submittingLocationRequest, setSubmittingLocationRequest] = useState(false);

const [locationRequests, setLocationRequests] = useState<any[]>([]);

  useEffect(() => { fetchUserData(); }, []);

  // ─── Fetch user + family data ──────────────
  async function fetchUserData() {
    try {
      const user = auth.currentUser;
      if (!user) return;

      const userDoc = await getDoc(doc(db, 'users', user.uid));

if (userDoc.exists()) {
  const data = userDoc.data();

  console.log('USER DATA:', data);
  console.log('FAMILY ID:', data.familyId);
  console.log('FAMILY NAME:', data.familyName);

  setUserData(data);

  if (data.familyId) {
    await loadFamily(data.familyId);
  } else {
    console.log('❌ USER HAS NO FAMILY ID');
  }

} else {
  console.log('⚠️ ADMIN ELSE RUNNING');

  setUserData({
    fullName: 'Admin',
    familyName: 'Parish Admin',
    wardName: '',
    unitName: '',
    email: user.email,
    photoUrl: '',
  });
}
    } catch (error) {
      console.log('Error fetching user:', error);
    } finally {
      setLoading(false);
    }
  }
  async function handleForgotPassword() {
  const user = auth.currentUser;
  if (!user || !user.email) {
    Alert.alert('Error', 'No email found for this account');
    return;
  }

  Alert.alert(
    'Reset Password',
    `Send password reset email to ${user.email}?`,
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Send',
        onPress: async () => {
          try {
            const { sendPasswordResetEmail } = await import('firebase/auth');
            await sendPasswordResetEmail(auth, user.email!);
            Alert.alert(
              'Email Sent',
              `Password reset email sent to ${user.email}. Check your inbox.`
            );
          } catch (error) {
            Alert.alert('Error', 'Failed to send reset email. Please try again.');
          }
        }
      }
    ]
  );
}

async function loadFamily(familyId: string) {
  console.log('========== LOAD FAMILY ==========');
  console.log('Family ID:', familyId);

  if (!familyId) {
    console.log('❌ No family ID');
    return;
  }

  setLoadingFamily(true);

  try {
    // 1. Get family document
    const familyRef = doc(db, 'families', familyId);
    const familySnapshot = await getDoc(familyRef);

    if (!familySnapshot.exists()) {
      console.log('❌ FAMILY NOT FOUND');
      return;
    }

    const family = familySnapshot.data();

    console.log('✅ FAMILY FOUND:', family);

    // 2. Get all members belonging to this family
    const membersQuery = query(
      collection(db, 'members'),
      where('familyId', '==', familyId)
    );

    const membersSnapshot = await getDocs(membersQuery);

    const members = membersSnapshot.docs.map(memberDoc => ({
      id: memberDoc.id,
      ...memberDoc.data(),
    })) as FamilyMember[];

    console.log('👨‍👩‍👧 MEMBERS FOUND:', members.length);

    // 3. Combine family + members
    setFamilyDocId(familyId);

    setFamilyData({
      id: familyId,
      familyName: family.familyName || '',
      phone1: family.phone1 || '',
      phone2: family.phone2 || '',
      email: family.email || '',
      wardName: family.wardName || '',
      unitName: family.unitName || '',
      photoUrl: family.photoUrl || '',
      memberCount: family.memberCount || members.length,
      members,
    });

    // 4. Fill edit fields
    setEditFamilyName(family.familyName || '');
    setEditPhone1(family.phone1 || '');
    setEditPhone2(family.phone2 || '');
    setEditEmail(family.email || '');

  } catch (error) {
    console.log('❌ ERROR LOADING FAMILY:', error);
  } finally {
    setLoadingFamily(false);
  }
}

  // ─── Family Photo ──────────────────────────
  async function handleChangeFamilyPhoto() {
    if (!familyDocId && !isAdmin) {
      Alert.alert('Error', 'Family record not found');
      return;
    }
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
      setUploadingFamilyPhoto(true);
      try {
        const photoUrl = await uploadImageToCloudinary(result.assets[0].uri);
        const user = auth.currentUser;
        if (!user) return;
        await updateDoc(doc(db, 'users', user.uid), { photoUrl });
        if (familyDocId) {
          await updateDoc(doc(db, 'families', familyDocId), { photoUrl });
          setFamilyData(prev => prev ? { ...prev, photoUrl } : prev);
        }
        setUserData((prev: any) => ({ ...prev, photoUrl }));
        Alert.alert('Success', 'Family photo updated');
      } catch {
        Alert.alert('Error', 'Failed to upload photo');
      } finally {
        setUploadingFamilyPhoto(false);
      }
    }
  }

  // ─── Save Family Details ───────────────────
  async function handleSaveDetails() {
    if (!editFamilyName) {
      Alert.alert('Error', 'Family name is required');
      return;
    }
    setSavingDetails(true);
    try {
      const user = auth.currentUser;
      if (!user) return;
      await updateDoc(doc(db, 'users', user.uid), {
        familyName: editFamilyName,

        phone: editPhone1,
      });
      if (familyDocId) {
        await updateDoc(doc(db, 'families', familyDocId), {
          familyName: editFamilyName,
  
          phone1: editPhone1,
          phone2: editPhone2,
          email: editEmail,
        });
        setFamilyData(prev => prev ? {
          ...prev,
          familyName: editFamilyName,

          phone1: editPhone1,
          phone2: editPhone2,
          email: editEmail,
        } : prev);
      }
      setShowEditModal(false);
      Alert.alert('Success', 'Details updated successfully');
    } catch {
      Alert.alert('Error', 'Failed to update details');
    } finally {
      setSavingDetails(false);
    }
  }

  // ─── Member Photo ──────────────────────────
  async function pickMemberPhoto() {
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
      setUploadingMemberPhoto(true);
      try {
        const photoUrl = await uploadImageToCloudinary(result.assets[0].uri);
        setMemberForm(prev => ({ ...prev, profilePhoto: photoUrl }));
      } catch {
        Alert.alert('Error', 'Failed to upload photo');
      } finally {
        setUploadingMemberPhoto(false);
      }
    }
  }

  // ─── Open Member Form ──────────────────────
  function openMemberForm(mode: 'add' | 'edit', index?: number) {
     console.log('🔥 OPEN MEMBER FORM:', mode);
    setMemberMode(mode);
    if (mode === 'edit' && typeof index === 'number' && familyData) {
      setMemberIndex(index);
      setMemberForm({ ...EMPTY_MEMBER, ...familyData.members[index] });
    } else {
      setMemberIndex(null);
      setMemberForm(EMPTY_MEMBER);
    }
    setShowMemberModal(true);
  }

  // ─── Save Member ───────────────────────────
async function saveMember() {
  if (!memberForm.fullName.trim()) {
    Alert.alert('Error', 'Full name is required');
    return;
  }

  if (!memberForm.role) {
    Alert.alert('Error', 'Please select a role');
    return;
  }

  if (!familyDocId) {
    Alert.alert('Error', 'Family record not found');
    return;
  }

  setSavingMember(true);

  try {
    // -----------------------------------------
    // EDIT EXISTING MEMBER
    // -----------------------------------------
    if (memberMode === 'edit') {
      if (!memberForm.id) {
        Alert.alert('Error', 'Member ID not found');
        return;
      }

      await updateDoc(doc(db, 'members', memberForm.id), {
        fullName: memberForm.fullName.trim(),
        baptismName: memberForm.baptismName,
        role: memberForm.role,
        occupation: memberForm.occupation,
        dob: memberForm.dob,
        marriageDate: memberForm.marriageDate,
        profilePhoto: memberForm.profilePhoto,
      });

      // Update UI immediately
      setFamilyData(prev => {
        if (!prev) return prev;

        const updatedMembers = prev.members.map(member =>
          member.id === memberForm.id
            ? { ...memberForm }
            : member
        );

        return {
          ...prev,
          members: updatedMembers,
        };
      });

      setShowMemberModal(false);

      Alert.alert('Success', 'Member updated successfully');
      return;
    }


// -----------------------------------------
// ADD NEW MEMBER
// -----------------------------------------

const familyRef = doc(db, 'families', familyDocId);

// Create a reference for the new member
const memberRef = doc(collection(db, 'members'));

const newMember: FamilyMember = {
  ...memberForm,
  id: memberRef.id,
};

let newMemberCount = 0;

await runTransaction(db, async (transaction) => {
  // Get the latest family data from Firestore
  const familySnapshot = await transaction.get(familyRef);

  if (!familySnapshot.exists()) {
    throw new Error('Family record not found');
  }

  const family = familySnapshot.data();

  const currentMemberCount = family.memberCount || 0;
  newMemberCount = currentMemberCount + 1;

  // Create the member
  transaction.set(memberRef, {
    familyId: familyDocId,
    fullName: memberForm.fullName.trim(),
    baptismName: memberForm.baptismName,
    role: memberForm.role,
    occupation: memberForm.occupation,
    dob: memberForm.dob,
    marriageDate: memberForm.marriageDate,
    profilePhoto: memberForm.profilePhoto,
    createdAt: new Date().toISOString(),
  });

  // Update family member count
  transaction.update(familyRef, {
    memberCount: newMemberCount,
  });
});

// Update UI
setFamilyData(prev => {
  if (!prev) return prev;

  return {
    ...prev,
    members: [...prev.members, newMember],
    memberCount: newMemberCount,
  };
});

setShowMemberModal(false);

Alert.alert(
  'Success',
  'Member added successfully'
);

  } catch (error) {
    console.log('❌ MEMBER SAVE ERROR:', error);
    Alert.alert('Error', 'Failed to save member');
  } finally {
    setSavingMember(false);
  }
}

  // ─── Delete Member ─────────────────────────
async function deleteMember(index: number) {
  if (!familyDocId || !familyData) return;

  const member = familyData.members[index];

  if (!member?.id) {
    Alert.alert('Error', 'Member ID not found');
    return;
  }

  Alert.alert(
    'Delete Member',
    `Are you sure you want to remove ${member.fullName} from this family?`,
    [
      {
        text: 'Cancel',
        style: 'cancel',
      },
      {
        text: 'Delete',
        style: 'destructive',

        onPress: async () => {
          try {
            // Delete actual member document
            await deleteDoc(
              doc(db, 'members', member.id)
            );

            // Calculate new count
            const newMemberCount = Math.max(
              0,
              familyData.members.length - 1
            );

            // Update family count
            await updateDoc(
              doc(db, 'families', familyDocId),
              {
                memberCount: newMemberCount,
              }
            );

            // Update UI
            setFamilyData(prev => {
              if (!prev) return prev;

              return {
                ...prev,
                members: prev.members.filter(
                  m => m.id !== member.id
                ),
                memberCount: newMemberCount,
              };
            });

            setExpandedMember(null);

            Alert.alert(
              'Success',
              'Member deleted successfully'
            );

          } catch (error) {
            console.log(
              '❌ DELETE MEMBER ERROR:',
              error
            );

            Alert.alert(
              'Error',
              'Failed to delete member'
            );
          }
        },
      },
    ]
  );
}

  // ─── Change Password ───────────────────────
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
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('');
      Alert.alert('Success', 'Password changed successfully');
    } catch (error: any) {
      if (error.code === 'auth/wrong-password') {
        Alert.alert('Error', 'Current password is incorrect');
      } else {
        Alert.alert('Error', 'Failed to change password');
      }
    } finally {
      setChangingPassword(false);
    }
  }

  // ─── Load Wards ──────────────────────────────
async function fetchWardsForRequest() {
  setLoadingWards(true);

  try {
    const snapshot = await getDocs(collection(db, 'wards'));

    const data = snapshot.docs.map(d => ({
      id: d.id,
      ...d.data(),
    }));

    setWards(data);
  } catch (error) {
    console.log('❌ ERROR LOADING WARDS:', error);
    Alert.alert('Error', 'Failed to load wards');
  } finally {
    setLoadingWards(false);
  }
}


// ─── Load Units for Selected Ward ────────────
async function fetchUnitsForRequest(wardId: string) {
  setLoadingUnits(true);

  try {
    const q = query(
      collection(db, 'units'),
      where('wardId', '==', wardId)
    );

    const snapshot = await getDocs(q);

    const data = snapshot.docs.map(d => ({
      id: d.id,
      ...d.data(),
    }));

    setUnits(data);
  } catch (error) {
    console.log('❌ ERROR LOADING UNITS:', error);
    Alert.alert('Error', 'Failed to load units');
  } finally {
    setLoadingUnits(false);
  }
}


// ─── Open Location Request ───────────────────
function openLocationRequest() {
  if (!familyData || !familyDocId) {
    Alert.alert('Error', 'Family information not found');
    return;
  }

  setSelectedWardId('');
  setSelectedWardName('');
  setSelectedUnitId('');
  setSelectedUnitName('');
  setUnits([]);

  setShowLocationModal(true);

  fetchWardsForRequest();
}


// ─── Submit Ward / Unit Change Request ───────
async function submitLocationRequest() {
  if (!familyData || !familyDocId) {
    Alert.alert('Error', 'Family information not found');
    return;
  }

  if (!selectedWardId || !selectedUnitId) {
    Alert.alert('Error', 'Please select both ward and unit');
    return;
  }

  // Don't allow requesting the same location
  if (
    selectedWardId === userData?.wardId &&
    selectedUnitId === userData?.unitId
  ) {
    Alert.alert(
      'No Change',
      'This is already your current ward and unit.'
    );
    return;
  }

  setSubmittingLocationRequest(true);

  try {
    const user = auth.currentUser;

    if (!user) {
      Alert.alert('Error', 'User not logged in');
      return;
    }

    await addDoc(collection(db, 'wardUnitChangeRequests'), {
      userId: user.uid,

      familyId: familyDocId,
      familyName: familyData.familyName,

      // Current location
      currentWardId: userData?.wardId || '',
      currentWardName: familyData.wardName || '',
      currentUnitId: userData?.unitId || '',
      currentUnitName: familyData.unitName || '',

      // Requested location
      requestedWardId: selectedWardId,
      requestedWardName: selectedWardName,
      requestedUnitId: selectedUnitId,
      requestedUnitName: selectedUnitName,

      status: 'pending',

      createdAt: new Date().toISOString(),
    });

    setShowLocationModal(false);

    Alert.alert(
      'Request Submitted',
      'Your ward and unit change request has been sent to the parish admin for approval.'
    );

  } catch (error) {
    console.log('❌ LOCATION REQUEST ERROR:', error);

    Alert.alert(
      'Error',
      'Failed to submit the change request'
    );
  } finally {
    setSubmittingLocationRequest(false);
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

  // ─── Can Edit Check ────────────────────────
  // Admin or user with matching family can edit
  const canEdit = isAdmin || !!familyDocId;

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1a4c8b" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
 
      {/* ── Profile Header ── */}
  <ImageBackground
  source={require('../../assets/images/header.png')}
  style={styles.header}
  imageStyle={styles.headerImage}
>
  <View style={styles.headerOverlay} />

  <TouchableOpacity
    onPress={handleChangeFamilyPhoto}
    disabled={uploadingFamilyPhoto}
  >
    {uploadingFamilyPhoto ? (
      <View style={styles.photoPlaceholder}>
        <ActivityIndicator color="white" />
      </View>
    ) : familyData?.photoUrl || userData?.photoUrl ? (
      <Image
        source={{ uri: familyData?.photoUrl || userData?.photoUrl }}
        style={styles.photo}
      />
    ) : (
      <View style={styles.photoPlaceholder}>
        <Text style={styles.photoEmoji}>👤</Text>
      </View>
    )}

    <View style={styles.cameraIcon}>
      <Text style={styles.cameraIconText}>📷</Text>
    </View>
  </TouchableOpacity>

<Text style={styles.name}>
  {familyData?.familyName || userData?.familyName || 'Family'}
</Text>

<Text style={styles.subtitle}>
  {familyData?.wardName || ''}
  {familyData?.unitName ? ` • ${familyData.unitName}` : ''}
</Text>

<Text style={styles.emailText}>
  {userData?.email || ''}
</Text>

</ImageBackground>
      

      {/* ── Family Information Card ── */}
      {loadingFamily ? (
        <View style={styles.section}>
          <ActivityIndicator color="#1a4c8b" />
        </View>
      ) : familyData ? (
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Family Information</Text>
            {canEdit && (
              <TouchableOpacity onPress={() => setShowEditModal(true)}>
                <Text style={styles.editLink}>✏️ Edit</Text>
              </TouchableOpacity>
            )}
          </View>
          <View style={styles.card}>
  <Row label="Family Name" value={familyData.familyName} />
  <Row label="Ward" value={familyData.wardName} />
  <Row label="Unit" value={familyData.unitName} />
  <Row label="Phone 1" value={familyData.phone1} />
  {familyData.phone2 ? <Row label="Phone 2" value={familyData.phone2} /> : null}
  {familyData.email ? <Row label="Email" value={familyData.email} /> : null}
  <Row
    label="Members"
    value={`${familyData.memberCount || familyData.members?.length || 0} members`}
    last
  />
</View>

<TouchableOpacity
  style={styles.locationRequestButton}
  onPress={openLocationRequest}
>
  <Text style={styles.locationRequestIcon}>📍</Text>

  <View style={{ flex: 1 }}>
    <Text style={styles.locationRequestTitle}>
      Request Ward / Unit Change
    </Text>

    <Text style={styles.locationRequestSubtitle}>
      Changes require admin approval
    </Text>
  </View>

  <Text style={styles.arrow}>›</Text>
</TouchableOpacity>

        </View>
        
      ) : null}

      {/* ── Family Members ── */}
      {familyData && (
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Family Members</Text>
            {canEdit && (
<TouchableOpacity
  style={styles.addBtn}
  onPress={() =>
    router.push({
      pathname: '/adminscreens/addmember',
      params: {
        familyId: familyDocId,
        familyName: familyData?.familyName || '',
      },
    })
  }
>
  <Text style={styles.addBtnText}>+ Add Member</Text>
</TouchableOpacity>
            )}
          </View>

          {(!familyData.members || familyData.members.length === 0) ? (
            <View style={styles.emptyMembers}>
              <Text style={styles.emptyMembersText}>No members added yet</Text>
            </View>
          ) : (
            familyData.members.map((member, index) => (
             <TouchableOpacity
  key={member.id}
  style={styles.memberCard}
  onPress={() => setExpandedMember(expandedMember === index ? null : index)}
  activeOpacity={0.8}
>
                <View style={styles.memberCardTop}>
                  {/* Member Photo */}
                  {member.profilePhoto ? (
                    <Image source={{ uri: member.profilePhoto }} style={styles.memberPhoto} />
                  ) : (
                    <View style={styles.memberAvatar}>
                      <Text style={styles.memberAvatarText}>
                        {member.fullName?.charAt(0)?.toUpperCase() || '?'}
                      </Text>
                    </View>
                  )}

                  {/* Member Info */}
                  <View style={styles.memberInfo}>
                    <Text style={styles.memberName}>{member.fullName}</Text>
                    <Text style={styles.memberRole}>{member.role}</Text>
                    {member.occupation ? (
                      <Text style={styles.memberOccupation}>{member.occupation}</Text>
                    ) : null}
                  </View>

                  {/* Admin Actions */}
                  {canEdit && (
                    <View style={styles.memberActions}>
                     <TouchableOpacity
  style={styles.memberEditBtn}
  onPress={() => {
    console.log('🔥 EDIT MEMBER PRESSED:', index, member.fullName);
    openMemberForm('edit', index);
  }}
>
  <Text style={styles.memberEditBtnText}>✏️</Text>
</TouchableOpacity>
                      <TouchableOpacity
                        style={styles.memberDeleteBtn}
                        onPress={() => deleteMember(index)}
                      >
                        <Text style={styles.memberDeleteBtnText}>🗑️</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>

                {/* Expanded Details */}
                {expandedMember === index && (
                  <View style={styles.memberExpanded}>
                    {member.baptismName ? <ExpandRow label="Baptism Name" value={member.baptismName} /> : null}
                    {member.dob ? <ExpandRow label="Date of Birth" value={member.dob} /> : null}
                    {member.marriageDate ? <ExpandRow label="Marriage Date" value={member.marriageDate} /> : null}
                  </View>
                )}
              </TouchableOpacity>
            ))
          )}
        </View>
      )}

      {/* ── Account Options ── */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Account</Text>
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

      {/* ── Logout ── */}
      <View style={styles.section}>
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>
      </View>

      {/* ── Edit Family Modal ── */}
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
        
            
            <Text style={styles.modalLabel}>Phone 1</Text>
            <TextInput style={styles.modalInput} value={editPhone1} onChangeText={setEditPhone1} placeholder="Phone 1" keyboardType="phone-pad" />
            <Text style={styles.modalLabel}>Phone 2</Text>
            <TextInput style={styles.modalInput} value={editPhone2} onChangeText={setEditPhone2} placeholder="Phone 2 (optional)" keyboardType="phone-pad" />
            <Text style={styles.modalLabel}>Email</Text>
            <TextInput style={styles.modalInput} value={editEmail} onChangeText={setEditEmail} placeholder="Email (optional)" keyboardType="email-address" autoCapitalize="none" />
          </ScrollView>
        </View>
      </Modal>

   
{/* ── Add/Edit Member Modal ── */}
<Modal
  visible={showMemberModal}
  animationType="slide"
  presentationStyle="pageSheet"
>
  <View style={styles.modalContainer}>

    {/* Header */}
    <View style={styles.modalHeader}>

      <TouchableOpacity
        onPress={() => setShowMemberModal(false)}
      >
        <Text style={styles.modalCancel}>
          Cancel
        </Text>
      </TouchableOpacity>

      <Text style={styles.modalTitle}>
        {memberMode === 'edit' ? 'Edit Member' : 'Add Member'}
      </Text>

      <TouchableOpacity
        onPress={saveMember}
        disabled={savingMember}
      >
        {savingMember ? (
          <ActivityIndicator
            size="small"
            color="#1a4c8b"
          />
        ) : (
          <Text style={styles.modalSave}>
            Save
          </Text>
        )}
      </TouchableOpacity>

    </View>

    <ScrollView style={styles.modalContent}>

      {/* Member Photo */}
      <TouchableOpacity
        style={styles.memberPhotoPicker}
        onPress={pickMemberPhoto}
        disabled={uploadingMemberPhoto}
      >
        {uploadingMemberPhoto ? (

          <View style={styles.memberPhotoPlaceholder}>
            <ActivityIndicator color="#1a4c8b" />
          </View>

        ) : memberForm.profilePhoto ? (

          <Image
            source={{ uri: memberForm.profilePhoto }}
            style={styles.memberPhotoPreview}
          />

        ) : (

          <View style={styles.memberPhotoPlaceholder}>
            <Text style={styles.memberPhotoPlaceholderText}>
              📷
            </Text>

            <Text style={styles.memberPhotoPlaceholderLabel}>
              Add Photo
            </Text>
          </View>

        )}
      </TouchableOpacity>


      {/* Full Name */}
      <Text style={styles.modalLabel}>
        Full Name *
      </Text>

      <TextInput
        style={styles.modalInput}
        value={memberForm.fullName}
        onChangeText={value =>
          setMemberForm(prev => ({
            ...prev,
            fullName: value,
          }))
        }
        placeholder="Full Name"
      />


      {/* Baptism Name */}
      <Text style={styles.modalLabel}>
        Baptism Name
      </Text>

      <TextInput
        style={styles.modalInput}
        value={memberForm.baptismName}
        onChangeText={value =>
          setMemberForm(prev => ({
            ...prev,
            baptismName: value,
          }))
        }
        placeholder="Baptism Name"
      />


      {/* Role */}
      <Text style={styles.modalLabel}>
        Role *
      </Text>

      <View style={styles.rolesContainer}>

        {ROLES.map(role => (

          <TouchableOpacity
            key={role}
            style={[
              styles.roleBtn,
              memberForm.role === role &&
                styles.roleBtnSelected,
            ]}
            onPress={() =>
              setMemberForm(prev => ({
                ...prev,
                role,
              }))
            }
          >

            <Text
              style={[
                styles.roleBtnText,
                memberForm.role === role &&
                  styles.roleBtnTextSelected,
              ]}
            >
              {role}
            </Text>

          </TouchableOpacity>

        ))}

      </View>


      {/* Occupation */}
      <Text style={styles.modalLabel}>
        Occupation
      </Text>

      <TextInput
        style={styles.modalInput}
        value={memberForm.occupation}
        onChangeText={value =>
          setMemberForm(prev => ({
            ...prev,
            occupation: value,
          }))
        }
        placeholder="e.g. Engineer / Studying - Class 10"
      />


      {/* Date of Birth */}
      <Text style={styles.modalLabel}>
        Date of Birth
      </Text>

      <TextInput
        style={styles.modalInput}
        value={memberForm.dob}
        onChangeText={value =>
          setMemberForm(prev => ({
            ...prev,
            dob: value,
          }))
        }
        placeholder="e.g. 15 Jan 1975"
      />


      {/* Marriage Date */}
      <Text style={styles.modalLabel}>
        Marriage Date
      </Text>

      <TextInput
        style={styles.modalInput}
        value={memberForm.marriageDate}
        onChangeText={value =>
          setMemberForm(prev => ({
            ...prev,
            marriageDate: value,
          }))
        }
        placeholder="e.g. 20 May 2000 (leave blank if not married)"
      />

    </ScrollView>

  </View>
</Modal>

     {/* ── Ward / Unit Change Modal ── */}
<Modal
  visible={showLocationModal}
  animationType="slide"
  presentationStyle="pageSheet"
>
  <View style={styles.modalContainer}>

    <View style={styles.modalHeader}>
      <TouchableOpacity
        onPress={() => setShowLocationModal(false)}
      >
        <Text style={styles.modalCancel}>Cancel</Text>
      </TouchableOpacity>

      <Text style={styles.modalTitle}>
        Change Ward / Unit
      </Text>

      <TouchableOpacity
        onPress={submitLocationRequest}
        disabled={submittingLocationRequest}
      >
        {submittingLocationRequest ? (
          <ActivityIndicator
            size="small"
            color="#1a4c8b"
          />
        ) : (
          <Text style={styles.modalSave}>
            Request
          </Text>
        )}
      </TouchableOpacity>
    </View>

    <ScrollView style={styles.modalContent}>

      <Text style={styles.locationCurrentText}>
        Current Location
      </Text>

      <View style={styles.currentLocationCard}>
        <Text style={styles.currentLocationText}>
          📍 {familyData?.wardName || '-'}
        </Text>

        <Text style={styles.currentLocationText}>
          🏘️ {familyData?.unitName || '-'}
        </Text>
      </View>


      <Text style={styles.modalLabel}>
        Select New Ward
      </Text>

      {loadingWards ? (
        <ActivityIndicator color="#1a4c8b" />
      ) : (
        wards.map((ward) => (
          <TouchableOpacity
            key={ward.id}
            style={[
              styles.locationOption,
              selectedWardId === ward.id &&
                styles.locationOptionSelected,
            ]}
            onPress={() => {
              setSelectedWardId(ward.id);
              setSelectedWardName(ward.name);

              setSelectedUnitId('');
              setSelectedUnitName('');
              setUnits([]);

              fetchUnitsForRequest(ward.id);
            }}
          >
            <Text
              style={[
                styles.locationOptionText,
                selectedWardId === ward.id &&
                  styles.locationOptionTextSelected,
              ]}
            >
              {ward.name}
            </Text>
          </TouchableOpacity>
        ))
      )}


      {selectedWardId && (
        <>
          <Text style={styles.modalLabel}>
            Select New Unit
          </Text>

          {loadingUnits ? (
            <ActivityIndicator color="#1a4c8b" />
          ) : units.length === 0 ? (
            <Text style={styles.noUnitsText}>
              No units found for this ward.
            </Text>
          ) : (
            units.map((unit) => (
              <TouchableOpacity
                key={unit.id}
                style={[
                  styles.locationOption,
                  selectedUnitId === unit.id &&
                    styles.locationOptionSelected,
                ]}
                onPress={() => {
                  setSelectedUnitId(unit.id);
                  setSelectedUnitName(unit.name);
                }}
              >
                <Text
                  style={[
                    styles.locationOptionText,
                    selectedUnitId === unit.id &&
                      styles.locationOptionTextSelected,
                  ]}
                >
                  {unit.name}
                </Text>
              </TouchableOpacity>
            ))
          )}
        </>
      )}

      <View style={styles.approvalNotice}>
        <Text style={styles.approvalNoticeText}>
          ℹ️ Ward and unit changes require approval from
          the parish administrator.
        </Text>
      </View>

    </ScrollView>
  </View>
</Modal>

      {/* ── Change Password Modal ── */}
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
            <TouchableOpacity
  style={styles.option}
  onPress={handleForgotPassword}
>
  <Text style={styles.optionIcon}>🔒</Text>
  <Text style={styles.optionText}>Forgot Password</Text>
  <Text style={styles.arrow}>›</Text>
</TouchableOpacity>
          </View>
          <ScrollView style={styles.modalContent}>
            <Text style={styles.modalLabel}>Current Password</Text>
            <TextInput style={styles.modalInput} value={currentPassword} onChangeText={setCurrentPassword} placeholder="Current password" secureTextEntry />
            <Text style={styles.modalLabel}>New Password</Text>
            <TextInput style={styles.modalInput} value={newPassword} onChangeText={setNewPassword} placeholder="New password (min 6 chars)" secureTextEntry />
            <Text style={styles.modalLabel}>Confirm New Password</Text>
            <TextInput style={styles.modalInput} value={confirmPassword} onChangeText={setConfirmPassword} placeholder="Confirm new password" secureTextEntry />
          </ScrollView>
        </View>
      </Modal>

    </ScrollView>
  );
}

// ─── Reusable Row Components ──────────────────
function Row({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[rowStyles.row, last && { borderBottomWidth: 0 }]}>
      <Text style={rowStyles.label}>{label}</Text>
      <Text style={rowStyles.value}>{value || '-'}</Text>
    </View>
  );
}

function ExpandRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={rowStyles.expandRow}>
      <Text style={rowStyles.expandLabel}>{label}</Text>
      <Text style={rowStyles.expandValue}>{value}</Text>
    </View>
  );
}

const rowStyles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  label: { fontSize: 13, color: '#888', fontWeight: '600' },
  value: { fontSize: 13, color: '#333', flex: 1, textAlign: 'right' },
  expandRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderTopWidth: 1, borderTopColor: '#f0f0f0' },
  expandLabel: { fontSize: 12, color: '#888' },
  expandValue: { fontSize: 12, color: '#333' },
});

// ─── Styles ───────────────────────────────────
const styles = StyleSheet.create({
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  container: { flex: 1, backgroundColor: '#f5f7fa' },

  // Header
 header: {
  paddingTop: 70,
  paddingBottom: 35,
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: 360,
  overflow: 'hidden',
},

headerImage: {
  resizeMode: 'cover',
  transform: [{ scale: 1.05 }],
},

headerOverlay: {
  ...StyleSheet.absoluteFillObject,
  backgroundColor: 'rgba(0, 0, 0, 0.35)',
},
  photo: { width: 100, height: 100, borderRadius: 50, borderWidth: 3, borderColor: 'white', marginBottom: 12 },
  photoPlaceholder: { width: 100, height: 100, borderRadius: 50, backgroundColor: '#2e6db4', justifyContent: 'center', alignItems: 'center', borderWidth: 3, borderColor: 'white', marginBottom: 12 },
  photoEmoji: { fontSize: 44 },
  cameraIcon: { position: 'absolute', bottom: 12, right: -2, backgroundColor: 'white', borderRadius: 14, padding: 3 },
  cameraIconText: { fontSize: 16 },
  name: { color: 'white', fontSize: 20, fontWeight: 'bold', marginTop: 4 },
subtitle: {
  color: '#dbe8ff',
  fontSize: 15,
  marginTop: 6,
  fontWeight: '500',
},

emailText: {
  color: '#dbe8ff',
  fontSize: 12,
  marginTop: 2,
},

  // Section
  section: { marginHorizontal: 15, marginTop: 18 },
  sectionHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitle: { fontSize: 13, fontWeight: 'bold', color: '#888', textTransform: 'uppercase', letterSpacing: 0.5 },
  editLink: { fontSize: 14, color: '#1a4c8b', fontWeight: '600' },

  // Card
  card: { backgroundColor: 'white', borderRadius: 12, padding: 15, elevation: 2, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 6 },

  // Add button
  addBtn: { backgroundColor: '#1a4c8b', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  addBtnText: { color: 'white', fontSize: 13, fontWeight: '600' },

  // Empty state
  emptyMembers: { backgroundColor: 'white', borderRadius: 12, padding: 20, alignItems: 'center' },
  emptyMembersText: { color: '#888', fontSize: 14 },

  // Member Card
  memberCard: { backgroundColor: 'white', borderRadius: 12, padding: 14, marginBottom: 10, elevation: 2, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 6 },
  memberCardTop: { flexDirection: 'row', alignItems: 'center' },
  memberPhoto: { width: 52, height: 52, borderRadius: 26, borderWidth: 2, borderColor: '#1a4c8b', marginRight: 12 },
  memberAvatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#1a4c8b', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  memberAvatarText: { color: 'white', fontSize: 22, fontWeight: 'bold' },
  memberInfo: { flex: 1 },
  memberName: { fontSize: 15, fontWeight: 'bold', color: '#1a4c8b' },
  memberRole: { fontSize: 13, color: '#555', marginTop: 2 },
  memberOccupation: { fontSize: 12, color: '#888', marginTop: 1 },
  memberActions: { flexDirection: 'row', gap: 6 },
  memberEditBtn: { backgroundColor: '#eef3fb', padding: 7, borderRadius: 8 },
  memberEditBtnText: { fontSize: 15 },
  memberDeleteBtn: { backgroundColor: '#fff0f0', padding: 7, borderRadius: 8 },
  memberDeleteBtnText: { fontSize: 15 },
  memberExpanded: { marginTop: 12, paddingTop: 4 },

  // Account options
  option: { backgroundColor: 'white', padding: 16, borderRadius: 12, flexDirection: 'row', alignItems: 'center', marginBottom: 8, elevation: 1, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 3 },
  optionIcon: { fontSize: 20, marginRight: 12 },
  optionText: { fontSize: 15, color: '#333', flex: 1 },
  arrow: { fontSize: 20, color: '#aaa' },

  // Logout
  logoutButton: { backgroundColor: '#ff3b30', padding: 16, borderRadius: 12, alignItems: 'center', marginBottom: 40 },
  logoutText: { color: 'white', fontSize: 16, fontWeight: 'bold' },

  // Modal
  modalContainer: { flex: 1, backgroundColor: '#f5f7fa' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#eee', paddingTop: 50 },
  modalTitle: { fontSize: 17, fontWeight: 'bold', color: '#1a4c8b' },
  modalCancel: { fontSize: 16, color: '#888' },
  modalSave: { fontSize: 16, color: '#1a4c8b', fontWeight: 'bold' },
  modalContent: { padding: 20 },
  modalLabel: { fontSize: 13, fontWeight: '600', color: '#555', marginBottom: 6, marginTop: 14 },
  modalInput: { backgroundColor: 'white', borderRadius: 10, padding: 14, fontSize: 15, borderWidth: 1, borderColor: '#e8ecf4', color: '#333' },

  // Roles
  rolesContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  roleBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: 'white', borderWidth: 2, borderColor: '#ddd' },
  roleBtnSelected: { backgroundColor: '#1a4c8b', borderColor: '#1a4c8b' },
  roleBtnText: { fontSize: 13, color: '#555' },
  roleBtnTextSelected: { color: 'white', fontWeight: 'bold' },

  // Member Photo Picker
  memberPhotoPicker: { alignSelf: 'center', marginBottom: 10, marginTop: 5 },
  memberPhotoPreview: { width: 90, height: 90, borderRadius: 45, borderWidth: 3, borderColor: '#1a4c8b' },
  memberPhotoPlaceholder: { width: 90, height: 90, borderRadius: 45, backgroundColor: '#eef3fb', justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#1a4c8b', borderStyle: 'dashed' },
  memberPhotoPlaceholderText: { fontSize: 28 },
  memberPhotoPlaceholderLabel: { fontSize: 11, color: '#888', marginTop: 2 },
  locationRequestButton: {
  backgroundColor: 'white',
  padding: 15,
  borderRadius: 12,
  marginTop: 10,
  flexDirection: 'row',
  alignItems: 'center',
  elevation: 1,
  shadowColor: '#000',
  shadowOpacity: 0.05,
  shadowRadius: 3,
},

locationRequestIcon: {
  fontSize: 22,
  marginRight: 12,
},

locationRequestTitle: {
  fontSize: 14,
  fontWeight: '600',
  color: '#1a4c8b',
},

locationRequestSubtitle: {
  fontSize: 11,
  color: '#888',
  marginTop: 3,
},

locationCurrentText: {
  fontSize: 13,
  fontWeight: 'bold',
  color: '#888',
  marginBottom: 8,
},

currentLocationCard: {
  backgroundColor: '#eef3fb',
  padding: 15,
  borderRadius: 10,
  marginBottom: 20,
},

currentLocationText: {
  fontSize: 14,
  color: '#1a4c8b',
  fontWeight: '600',
  marginBottom: 5,
},

locationOption: {
  backgroundColor: 'white',
  padding: 14,
  borderRadius: 10,
  marginBottom: 8,
  borderWidth: 2,
  borderColor: 'transparent',
  elevation: 1,
},

locationOptionSelected: {
  borderColor: '#1a4c8b',
  backgroundColor: '#eef3fb',
},

locationOptionText: {
  fontSize: 14,
  color: '#333',
},

locationOptionTextSelected: {
  color: '#1a4c8b',
  fontWeight: 'bold',
},

noUnitsText: {
  color: '#888',
  fontSize: 14,
  marginBottom: 15,
},

approvalNotice: {
  backgroundColor: '#fff8e1',
  padding: 14,
  borderRadius: 10,
  marginTop: 20,
  marginBottom: 30,
},

approvalNoticeText: {
  color: '#795548',
  fontSize: 12,
  lineHeight: 18,
},
});