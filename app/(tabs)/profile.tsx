import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { EmailAuthProvider, onAuthStateChanged, reauthenticateWithCredential, signOut, updatePassword } from 'firebase/auth';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { uploadImageToCloudinary } from '../../cloudinaryConfig';
import { DEFAULT_CHURCH_ID } from '../../constants/church';
import { DarkThemeColors } from '../../constants/theme';
import { auth, db } from '../../firebaseConfig';
import { useIsAdmin } from '../../hooks/useIsAdmin';
import {
  sortMembers,
  sortNewestFirst,
  sortUnits,
  sortWards,
} from '../../utils/sort';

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
  const insets = useSafeAreaInsets();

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

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        fetchUserData(currentUser);
      } else {
        setUserData(null);
        setLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  // ─── Fetch user + family data ──────────────
  async function fetchUserData(targetUser = auth.currentUser) {
    try {
      const user = targetUser;
      if (!user) {
        setUserData(null);
        return;
      }

      const userDoc = await getDoc(doc(db, 'users', user.uid));

      if (userDoc.exists()) {
        const data = userDoc.data();

        console.log('USER DATA:', data);
        console.log('FAMILY ID:', data.familyId);
        console.log('FAMILY NAME:', data.familyName);

        setUserData(data);

        // Auto-backfill churchId for admin profile if missing
        if (data.role === 'admin' && data.status === 'approved' && !data.churchId) {
          try {
            await updateDoc(doc(db, 'users', user.uid), {
              churchId: DEFAULT_CHURCH_ID,
            });
            data.churchId = DEFAULT_CHURCH_ID;
          } catch (err) {
            console.error('Failed to backfill admin churchId:', err);
          }
        }

        if (data.familyId) {
          await loadFamily(data.familyId);
        } else if (data.role === 'admin') {
          console.log('Parish Administrator account active (administrative role, no family association)');
        } else {
          console.log('Notice: user has no family ID registered');
        }

        // Fetch user's pending ward/unit change requests
        try {
          const reqQ = query(
            collection(db, 'wardUnitChangeRequests'),
            where('userId', '==', user.uid)
          );
          const reqSnap = await getDocs(reqQ);
          const reqs = reqSnap.docs.map(d => ({ id: d.id, ...d.data() }));
          setLocationRequests(sortNewestFirst(reqs));
        } catch (reqErr) {
          console.log('Error fetching user location requests:', reqErr);
        }

      } else {
        console.log('User profile not found in Firestore');
        setUserData(null);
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

      const members = sortMembers(
        membersSnapshot.docs.map(memberDoc => ({
          id: memberDoc.id,
          ...memberDoc.data(),
        })) as FamilyMember[]
      );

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
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setUploadingFamilyPhoto(true);
      try {
        const photoUrl = await uploadImageToCloudinary(asset.uri, {
          base64: asset.base64,
          mimeType: asset.mimeType,
        });
        const user = auth.currentUser;
        if (!user) return;
        await updateDoc(doc(db, 'users', user.uid), { photoUrl });
        if (familyDocId) {
          await updateDoc(doc(db, 'families', familyDocId), { photoUrl });
          setFamilyData(prev => prev ? { ...prev, photoUrl } : prev);
        }
        setUserData((prev: any) => ({ ...prev, photoUrl }));
        Alert.alert('Success', familyDocId ? 'Family photo updated' : 'Profile photo updated');
      } catch (error: any) {
        console.warn('Profile photo upload failed:', error?.message || error);
        Alert.alert('Photo Upload Failed', error?.message || 'Failed to upload photo');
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
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setUploadingMemberPhoto(true);
      try {
        const photoUrl = await uploadImageToCloudinary(asset.uri, {
          base64: asset.base64,
          mimeType: asset.mimeType,
        });
        setMemberForm(prev => ({ ...prev, profilePhoto: photoUrl }));
      } catch (error: any) {
        console.warn('Member photo upload failed:', error?.message || error);
        Alert.alert('Photo Upload Failed', error?.message || 'Failed to upload photo');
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
          churchId: userData?.churchId || DEFAULT_CHURCH_ID,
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
      if (error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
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

      setWards(sortWards(data));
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

      setUnits(sortUnits(data));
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
        churchId: userData?.churchId || DEFAULT_CHURCH_ID,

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
      fetchUserData();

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
  const pendingRequest = locationRequests.find(r => r.status === 'pending');

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1a4c8b" />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 24 }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >

      {/* ── Profile Header ── */}
      <ImageBackground
        source={require('../../assets/images/header.png')}
        style={[styles.header, { paddingTop: Math.max(insets.top, 20) + 20 }]}
        imageStyle={styles.headerImage}
      >
        <View style={styles.headerOverlay} pointerEvents="none" />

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
          {familyData?.familyName || userData?.fullName || userData?.familyName || (isAdmin ? 'Parish Administrator' : 'Family')}
        </Text>

        <Text style={styles.subtitle}>
          {familyData?.wardName
            ? `${familyData.wardName}${familyData.unitName ? ` • ${familyData.unitName}` : ''}`
            : (isAdmin ? 'Marth Mariam Forane Church, Thuruthy' : '')}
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

          {pendingRequest ? (
            <View style={styles.pendingRequestCard}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Text style={styles.locationRequestIcon}>⏳</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.pendingRequestTitle}>
                    Ward / Unit Change Pending
                  </Text>
                  <Text style={styles.pendingRequestDetails}>
                    Requested: {pendingRequest.requestedWardName} • {pendingRequest.requestedUnitName}
                  </Text>
                  <Text style={styles.pendingRequestSub}>
                    Submitted {pendingRequest.createdAt ? new Date(pendingRequest.createdAt).toLocaleDateString() : 'recently'} • Under Admin Review
                  </Text>
                </View>
              </View>
            </View>
          ) : (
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
          )}

        </View>

      ) : isAdmin ? (
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Administrator Account</Text>
          </View>
          <View style={styles.card}>
            <Row label="Role" value="Parish Administrator" />
            <Row label="Parish" value="Marth Mariam Forane Church, Thuruthy" />
            <Row label="Status" value="Approved" />
            <Row label="Email" value={userData?.email || ''} last />
          </View>

          <TouchableOpacity
            style={styles.adminDirectBtn}
            onPress={() => router.push('/admin')}
            activeOpacity={0.8}
          >
            <Text style={styles.adminDirectBtnText}>⚙️ Open Admin Panel</Text>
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
        <TouchableOpacity style={styles.option} onPress={handleForgotPassword}>
          <Text style={styles.optionIcon}>✉️</Text>
          <Text style={styles.optionText}>Reset Password via Email</Text>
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
          <ScrollView style={styles.modalContent} keyboardShouldPersistTaps="handled">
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

          <ScrollView style={styles.modalContent} keyboardShouldPersistTaps="handled">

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

          <ScrollView style={styles.modalContent} keyboardShouldPersistTaps="handled">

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
          </View>
          <ScrollView style={styles.modalContent} keyboardShouldPersistTaps="handled">
            <Text style={styles.modalLabel}>Current Password</Text>
            <TextInput style={styles.modalInput} value={currentPassword} onChangeText={setCurrentPassword} placeholder="Current password" secureTextEntry />
            <Text style={styles.modalLabel}>New Password</Text>
            <TextInput style={styles.modalInput} value={newPassword} onChangeText={setNewPassword} placeholder="New password (min 6 chars)" secureTextEntry />
            <Text style={styles.modalLabel}>Confirm New Password</Text>
            <TextInput style={styles.modalInput} value={confirmPassword} onChangeText={setConfirmPassword} placeholder="Confirm new password" secureTextEntry />
            <TouchableOpacity style={{ marginTop: 24, alignItems: 'center', paddingVertical: 10 }} onPress={handleForgotPassword}>
              <Text style={{ color: '#1a4c8b', fontSize: 14, fontWeight: '600' }}>Forgot password? Send reset email</Text>
            </TouchableOpacity>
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
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: DarkThemeColors.surfaceBorder },
  label: { fontSize: 13, color: DarkThemeColors.textSecondary, fontWeight: '600' },
  value: { fontSize: 13, color: DarkThemeColors.textPrimary, flex: 1, textAlign: 'right' },
  expandRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7, borderTopWidth: 1, borderTopColor: DarkThemeColors.surfaceBorder },
  expandLabel: { fontSize: 12, color: DarkThemeColors.textSecondary },
  expandValue: { fontSize: 12, color: DarkThemeColors.textPrimary },
});

// ─── Styles ───────────────────────────────────
const styles = StyleSheet.create({
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: DarkThemeColors.background },
  container: { flex: 1, backgroundColor: DarkThemeColors.background },

  // Header
  header: {
    paddingBottom: 35,
    alignItems: 'center',
    justifyContent: 'flex-end',
    minHeight: 320,
    overflow: 'hidden',
    backgroundColor: '#0a1628',
  },

  headerImage: {
    resizeMode: 'cover',
    transform: [{ scale: 1.05 }],
  },

  headerOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(5, 10, 20, 0.55)',
  },
  photo: { width: 100, height: 100, borderRadius: 50, borderWidth: 3, borderColor: DarkThemeColors.primaryLight, marginBottom: 12 },
  photoPlaceholder: { width: 100, height: 100, borderRadius: 50, backgroundColor: DarkThemeColors.surfaceElevated, justifyContent: 'center', alignItems: 'center', borderWidth: 3, borderColor: DarkThemeColors.primary, marginBottom: 12 },
  photoEmoji: { fontSize: 44 },
  cameraIcon: { position: 'absolute', bottom: 12, right: -2, backgroundColor: DarkThemeColors.surfaceElevated, borderRadius: 14, padding: 4, borderWidth: 1, borderColor: DarkThemeColors.surfaceBorder },
  cameraIconText: { fontSize: 14 },
  name: { color: DarkThemeColors.textWhite, fontSize: 20, fontWeight: 'bold', marginTop: 4 },
  subtitle: {
    color: '#93c5fd',
    fontSize: 15,
    marginTop: 6,
    fontWeight: '500',
  },

  emailText: {
    color: DarkThemeColors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },

  // Section
  section: { marginHorizontal: 15, marginTop: 18 },
  sectionHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitle: { fontSize: 13, fontWeight: 'bold', color: DarkThemeColors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5 },
  editLink: { fontSize: 14, color: DarkThemeColors.primaryLight, fontWeight: '600' },

  // Card
  card: { backgroundColor: DarkThemeColors.surface, borderRadius: 14, padding: 16, elevation: 2, borderWidth: 1, borderColor: DarkThemeColors.surfaceBorder },

  // Add button
  addBtn: { backgroundColor: DarkThemeColors.primary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  addBtnText: { color: 'white', fontSize: 13, fontWeight: '600' },

  adminDirectBtn: {
    backgroundColor: '#1d4ed8',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#3b82f6',
  },
  adminDirectBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },

  // Empty state
  emptyMembers: { backgroundColor: DarkThemeColors.surface, borderRadius: 14, padding: 20, alignItems: 'center', borderWidth: 1, borderColor: DarkThemeColors.surfaceBorder },
  emptyMembersText: { color: DarkThemeColors.textMuted, fontSize: 14 },

  // Member Card
  memberCard: { backgroundColor: DarkThemeColors.surface, borderRadius: 14, padding: 14, marginBottom: 10, elevation: 2, borderWidth: 1, borderColor: DarkThemeColors.surfaceBorder },
  memberCardTop: { flexDirection: 'row', alignItems: 'center' },
  memberPhoto: { width: 52, height: 52, borderRadius: 26, borderWidth: 2, borderColor: DarkThemeColors.primaryLight, marginRight: 12 },
  memberAvatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: DarkThemeColors.surfaceElevated, borderWidth: 1, borderColor: DarkThemeColors.primary, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  memberAvatarText: { color: DarkThemeColors.textWhite, fontSize: 22, fontWeight: 'bold' },
  memberInfo: { flex: 1 },
  memberName: { fontSize: 15, fontWeight: 'bold', color: DarkThemeColors.textPrimary },
  memberRole: { fontSize: 13, color: DarkThemeColors.textSecondary, marginTop: 2 },
  memberOccupation: { fontSize: 12, color: DarkThemeColors.textMuted, marginTop: 1 },
  memberActions: { flexDirection: 'row', gap: 6 },
  memberEditBtn: { backgroundColor: DarkThemeColors.surfaceElevated, padding: 7, borderRadius: 8, borderWidth: 1, borderColor: DarkThemeColors.surfaceBorder },
  memberEditBtnText: { fontSize: 15 },
  memberDeleteBtn: { backgroundColor: 'rgba(239, 68, 68, 0.15)', padding: 7, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(239, 68, 68, 0.3)' },
  memberDeleteBtnText: { fontSize: 15 },
  memberExpanded: { marginTop: 12, paddingTop: 4 },

  // Account options
  option: { backgroundColor: DarkThemeColors.surface, padding: 16, borderRadius: 12, flexDirection: 'row', alignItems: 'center', marginBottom: 8, elevation: 1, borderWidth: 1, borderColor: DarkThemeColors.surfaceBorder },
  optionIcon: { fontSize: 20, marginRight: 12 },
  optionText: { fontSize: 15, color: DarkThemeColors.textPrimary, flex: 1 },
  arrow: { fontSize: 20, color: DarkThemeColors.textMuted },

  // Logout
  logoutButton: { backgroundColor: 'rgba(239, 68, 68, 0.18)', borderWidth: 1, borderColor: 'rgba(239, 68, 68, 0.4)', padding: 16, borderRadius: 12, alignItems: 'center', marginBottom: 40 },
  logoutText: { color: '#f87171', fontSize: 16, fontWeight: 'bold' },

  // Modal
  modalContainer: { flex: 1, backgroundColor: DarkThemeColors.background },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, backgroundColor: DarkThemeColors.surface, borderBottomWidth: 1, borderBottomColor: DarkThemeColors.surfaceBorder, paddingTop: 50 },
  modalTitle: { fontSize: 17, fontWeight: 'bold', color: DarkThemeColors.textPrimary },
  modalCancel: { fontSize: 16, color: DarkThemeColors.textSecondary },
  modalSave: { fontSize: 16, color: DarkThemeColors.primaryLight, fontWeight: 'bold' },
  modalContent: { padding: 20 },
  modalLabel: { fontSize: 13, fontWeight: '600', color: DarkThemeColors.textSecondary, marginBottom: 6, marginTop: 14 },
  modalInput: { backgroundColor: DarkThemeColors.inputBackground, borderRadius: 10, padding: 14, fontSize: 15, borderWidth: 1, borderColor: DarkThemeColors.surfaceBorder, color: DarkThemeColors.textPrimary },

  // Roles
  rolesContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  roleBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: DarkThemeColors.surfaceElevated, borderWidth: 1, borderColor: DarkThemeColors.surfaceBorder },
  roleBtnSelected: { backgroundColor: DarkThemeColors.primary, borderColor: DarkThemeColors.primaryLight },
  roleBtnText: { fontSize: 13, color: DarkThemeColors.textSecondary },
  roleBtnTextSelected: { color: 'white', fontWeight: 'bold' },

  // Member Photo Picker
  memberPhotoPicker: { alignSelf: 'center', marginBottom: 10, marginTop: 5 },
  memberPhotoPreview: { width: 90, height: 90, borderRadius: 45, borderWidth: 3, borderColor: DarkThemeColors.primaryLight },
  memberPhotoPlaceholder: { width: 90, height: 90, borderRadius: 45, backgroundColor: DarkThemeColors.surfaceElevated, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: DarkThemeColors.primary, borderStyle: 'dashed' },
  memberPhotoPlaceholderText: { fontSize: 28 },
  memberPhotoPlaceholderLabel: { fontSize: 11, color: DarkThemeColors.textSecondary, marginTop: 2 },
  locationRequestButton: {
    backgroundColor: DarkThemeColors.surfaceElevated,
    padding: 15,
    borderRadius: 12,
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
  },

  locationRequestIcon: {
    fontSize: 22,
    marginRight: 12,
  },

  locationRequestTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: DarkThemeColors.textPrimary,
  },

  locationRequestSubtitle: {
    fontSize: 11,
    color: DarkThemeColors.textSecondary,
    marginTop: 3,
  },

  pendingRequestCard: {
    backgroundColor: 'rgba(212, 175, 55, 0.12)',
    padding: 14,
    borderRadius: 12,
    marginTop: 10,
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.35)',
  },

  pendingRequestTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#facc15',
  },

  pendingRequestDetails: {
    fontSize: 13,
    color: DarkThemeColors.textPrimary,
    marginTop: 2,
    fontWeight: '500',
  },

  pendingRequestSub: {
    fontSize: 11,
    color: DarkThemeColors.textSecondary,
    marginTop: 3,
  },

  locationCurrentText: {
    fontSize: 13,
    fontWeight: 'bold',
    color: DarkThemeColors.textSecondary,
    marginBottom: 8,
  },

  currentLocationCard: {
    backgroundColor: DarkThemeColors.surfaceElevated,
    padding: 15,
    borderRadius: 10,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
  },

  currentLocationText: {
    fontSize: 14,
    color: DarkThemeColors.primaryLight,
    fontWeight: '600',
    marginBottom: 5,
  },

  locationOption: {
    backgroundColor: DarkThemeColors.surfaceElevated,
    padding: 14,
    borderRadius: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: DarkThemeColors.surfaceBorder,
  },

  locationOptionSelected: {
    borderColor: DarkThemeColors.primaryLight,
    backgroundColor: 'rgba(43, 108, 176, 0.25)',
  },

  locationOptionText: {
    fontSize: 14,
    color: DarkThemeColors.textPrimary,
  },

  locationOptionTextSelected: {
    color: DarkThemeColors.textWhite,
    fontWeight: 'bold',
  },

  noUnitsText: {
    color: DarkThemeColors.textMuted,
    fontSize: 14,
    marginBottom: 15,
  },

  approvalNotice: {
    backgroundColor: 'rgba(212, 175, 55, 0.1)',
    padding: 14,
    borderRadius: 10,
    marginTop: 20,
    marginBottom: 30,
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.25)',
  },

  approvalNoticeText: {
    color: '#fde047',
    fontSize: 12,
    lineHeight: 18,
  },
});