import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import {
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  signOut,
  updatePassword,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { uploadImageToCloudinary } from '../../cloudinaryConfig';
import { AppButton } from '../../components/ui/AppButton';
import { GroupedCard, ListRow } from '../../components/ui/GroupedCard';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { DEFAULT_CHURCH_ID } from '../../constants/church';
import { Theme } from '../../constants/theme';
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
  fullName: '',
  baptismName: '',
  role: '',
  occupation: '',
  dob: '',
  marriageDate: '',
  profilePhoto: '',
};

// ─── Main Component ───────────────────────────
export default function ProfileScreen() {
  const router = useRouter();
  const { isAdmin } = useIsAdmin();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();

  // Photo quick-look lightbox
  const [photoPreviewVisible, setPhotoPreviewVisible] = useState(false);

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
      let user = targetUser;
      if (!user) {
        if (typeof (auth as any).authStateReady === 'function') {
          await (auth as any).authStateReady();
          user = auth.currentUser;
        }
      }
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
            } catch {
              Alert.alert('Error', 'Failed to send reset email. Please try again.');
            }
          },
        },
      ]
    );
  }

  async function loadFamily(familyId: string) {
    console.log('========== LOAD FAMILY ==========');
    console.log('Family ID:', familyId);

    if (!familyId) {
      return;
    }

    setLoadingFamily(true);

    try {
      // 1. Get family document
      const familyRef = doc(db, 'families', familyId);
      const familySnapshot = await getDoc(familyRef);

      if (!familySnapshot.exists()) {
        console.log('FAMILY NOT FOUND');
        return;
      }

      const family = familySnapshot.data();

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
      console.log('ERROR LOADING FAMILY:', error);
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
          setFamilyData(prev => (prev ? { ...prev, photoUrl } : prev));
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
        try {
          await setDoc(
            doc(db, 'familyDirectoryIndex', familyDocId),
            { familyName: editFamilyName },
            { merge: true }
          );
        } catch (idxErr) {
          console.warn('familyDirectoryIndex sync skipped:', idxErr);
        }
        setFamilyData(prev =>
          prev
            ? {
                ...prev,
                familyName: editFamilyName,
                phone1: editPhone1,
                phone2: editPhone2,
                email: editEmail,
              }
            : prev
        );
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

        setFamilyData(prev => {
          if (!prev) return prev;

          const updatedMembers = prev.members.map(member =>
            member.id === memberForm.id ? { ...memberForm } : member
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

      const familyRef = doc(db, 'families', familyDocId);
      const memberRef = doc(collection(db, 'members'));

      const newMember: FamilyMember = {
        ...memberForm,
        id: memberRef.id,
      };

      let newMemberCount = 0;

      await runTransaction(db, async (transaction) => {
        const familySnapshot = await transaction.get(familyRef);

        if (!familySnapshot.exists()) {
          throw new Error('Family record not found');
        }

        const family = familySnapshot.data();
        const currentMemberCount = family.memberCount || 0;
        newMemberCount = currentMemberCount + 1;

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

        transaction.update(familyRef, {
          memberCount: newMemberCount,
        });
      });

      setFamilyData(prev => {
        if (!prev) return prev;

        return {
          ...prev,
          members: [...prev.members, newMember],
          memberCount: newMemberCount,
        };
      });

      setShowMemberModal(false);
      Alert.alert('Success', 'Member added successfully');
    } catch (error) {
      console.log('MEMBER SAVE ERROR:', error);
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
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteDoc(doc(db, 'members', member.id));

              const newMemberCount = Math.max(0, familyData.members.length - 1);

              await updateDoc(doc(db, 'families', familyDocId), {
                memberCount: newMemberCount,
              });

              setFamilyData(prev => {
                if (!prev) return prev;

                return {
                  ...prev,
                  members: prev.members.filter(m => m.id !== member.id),
                  memberCount: newMemberCount,
                };
              });

              setExpandedMember(null);
              Alert.alert('Success', 'Member deleted successfully');
            } catch (error) {
              console.log('DELETE MEMBER ERROR:', error);
              Alert.alert('Error', 'Failed to delete member');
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
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      Alert.alert('Success', 'Password changed successfully');
    } catch (error: any) {
      if (error?.code === 'auth/wrong-password' || error?.code === 'auth/invalid-credential') {
        Alert.alert('Error', 'Current password is incorrect.');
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
      console.log('ERROR LOADING WARDS:', error);
      Alert.alert('Error', 'Failed to load wards');
    } finally {
      setLoadingWards(false);
    }
  }

  // ─── Load Units for Selected Ward ────────────
  async function fetchUnitsForRequest(wardId: string) {
    setLoadingUnits(true);

    try {
      const q = query(collection(db, 'units'), where('wardId', '==', wardId));
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data(),
      }));
      setUnits(sortUnits(data));
    } catch (error) {
      console.log('ERROR LOADING UNITS:', error);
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

    if (locationRequests.some((r) => r.status === 'pending')) {
      Alert.alert(
        'Request Already Pending',
        'You already have a pending ward/unit change request awaiting administrator review.'
      );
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

    if (locationRequests.some((r) => r.status === 'pending')) {
      Alert.alert(
        'Request Already Pending',
        'You already have a pending ward/unit change request awaiting administrator review.'
      );
      return;
    }

    if (!selectedWardId || !selectedUnitId) {
      Alert.alert('Error', 'Please select both ward and unit');
      return;
    }

    if (selectedWardId === userData?.wardId && selectedUnitId === userData?.unitId) {
      Alert.alert('No Change', 'This is already your current ward and unit.');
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

        currentWardId: userData?.wardId || '',
        currentWardName: familyData.wardName || '',
        currentUnitId: userData?.unitId || '',
        currentUnitName: familyData.unitName || '',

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
      console.log('LOCATION REQUEST ERROR:', error);
      Alert.alert('Error', 'Failed to submit the change request');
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

  const canEdit = isAdmin || !!familyDocId;
  const pendingRequest = locationRequests.find(r => r.status === 'pending');
  const latestRequest = locationRequests.length > 0 ? locationRequests[0] : null;
  const avatarUri = familyData?.photoUrl || userData?.photoUrl || '';
  const displayName =
    familyData?.familyName ||
    userData?.fullName ||
    userData?.familyName ||
    (isAdmin ? 'Parish Administrator' : 'Parishioner');
  const displayInitial = displayName.trim().charAt(0).toUpperCase() || 'P';

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Theme.colors.accent} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 20) + 28 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Top Editorial Tab Header */}
        <View
          style={[
            styles.topHeader,
            { paddingTop: Math.max(insets.top, Theme.spacing.md) + Theme.spacing.sm },
          ]}
        >
          <Text style={styles.topEyebrow}>MY ACCOUNT</Text>
          <Text style={styles.topTitle}>Profile</Text>
        </View>

        {/* Unobstructed Profile Identity Card */}
        <GroupedCard style={styles.identityCard}>
          <View style={styles.identityRow}>
            <View style={styles.avatarHitArea}>
              <Pressable
                onPress={() => setPhotoPreviewVisible(true)}
                disabled={uploadingFamilyPhoto}
                style={({ pressed }) => [styles.avatarTouch, pressed && styles.pressedOpacity]}
                accessibilityRole="button"
                accessibilityLabel="View profile photo"
              >
                {uploadingFamilyPhoto ? (
                  <View style={styles.avatarFallback}>
                    <ActivityIndicator color={Theme.colors.accent} />
                  </View>
                ) : avatarUri ? (
                  <Image source={{ uri: avatarUri }} style={styles.avatarImage} />
                ) : (
                  <View style={styles.avatarFallback}>
                    <Text style={styles.avatarInitial}>{displayInitial}</Text>
                  </View>
                )}
              </Pressable>

              <Pressable
                onPress={handleChangeFamilyPhoto}
                disabled={uploadingFamilyPhoto}
                style={({ pressed }) => [styles.cameraHitTarget, pressed && styles.pressedOpacity]}
                accessibilityRole="button"
                accessibilityLabel="Change profile photo"
              >
                <View style={styles.cameraBadge}>
                  <Ionicons name="camera-outline" size={16} color={Theme.colors.accent} />
                </View>
              </Pressable>
            </View>

            <View style={styles.identityTextCol}>
              <Text style={styles.identityName} numberOfLines={2}>
                {displayName}
              </Text>
              <Text style={styles.identityChurch} numberOfLines={1}>
                Marth Mariam Forane Church, Thuruthy
              </Text>
              {!!userData?.email && (
                <Text style={styles.identityEmail} numberOfLines={1}>
                  {userData.email}
                </Text>
              )}
              {familyData?.wardName ? (
                <View style={styles.locationPill}>
                  <Text style={styles.locationPillText}>
                    {familyData.wardName}
                    {familyData.unitName ? ` · ${familyData.unitName}` : ''}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        </GroupedCard>

        {/* Conditional Role / Family Content */}
        {loadingFamily ? (
          <View style={styles.inlineLoader}>
            <ActivityIndicator color={Theme.colors.accent} />
          </View>
        ) : familyData ? (
          <View style={styles.sectionBlock}>
            <SectionHeader
              title="My Family"
              rightLabel={canEdit ? 'Edit' : undefined}
              onRightPress={canEdit ? () => setShowEditModal(true) : undefined}
            />
            <GroupedCard>
              <ProfileInfoRow label="Family Name" value={familyData.familyName} />
              <ProfileInfoRow
                label="Location"
                value={`${familyData.wardName || '-'}${
                  familyData.unitName ? ` · ${familyData.unitName}` : ''
                }`}
              />
              <ProfileInfoRow label="Phone 1" value={familyData.phone1} tabular />
              {familyData.phone2 ? (
                <ProfileInfoRow label="Phone 2" value={familyData.phone2} tabular />
              ) : null}
              {familyData.email ? (
                <ProfileInfoRow label="Email" value={familyData.email} />
              ) : null}
              <ProfileInfoRow
                label="Members"
                value={`${familyData.memberCount || familyData.members?.length || 0}`}
                tabular
                isLast={!canEdit}
              />

              {canEdit && (
                <ListRow
                  title="Edit Family Details"
                  subtitle="Update family name, phone numbers, or email"
                  icon="create-outline"
                  iconColor={Theme.colors.accent}
                  showChevron
                  onPress={() => setShowEditModal(true)}
                  isLast={!!pendingRequest}
                />
              )}

              {!pendingRequest && (
                <ListRow
                  title="Request Ward / Unit Change"
                  subtitle={
                    latestRequest
                      ? `Last request (${latestRequest.requestedWardName || ''} · ${latestRequest.requestedUnitName || ''}): ${latestRequest.status}`
                      : 'Changes require administrator approval'
                  }
                  badgeText={
                    latestRequest?.status === 'approved'
                      ? 'Approved'
                      : latestRequest?.status === 'rejected'
                      ? 'Rejected'
                      : undefined
                  }
                  badgeTone={
                    latestRequest?.status === 'approved'
                      ? 'success'
                      : latestRequest?.status === 'rejected'
                      ? 'danger'
                      : 'accent'
                  }
                  icon="location-outline"
                  iconColor={Theme.colors.accent}
                  showChevron
                  onPress={openLocationRequest}
                  isLast
                />
              )}
            </GroupedCard>

            {pendingRequest && (
              <GroupedCard style={styles.pendingBanner}>
                <View style={styles.pendingIconWell}>
                  <Ionicons name="time-outline" size={20} color={Theme.colors.warning} />
                </View>
                <View style={styles.pendingTextCol}>
                  <View style={styles.pendingTitleRow}>
                    <Text style={styles.pendingTitle}>Ward / Unit Change Pending</Text>
                    <View style={styles.pendingBadge}>
                      <Text style={styles.pendingBadgeText}>Pending</Text>
                    </View>
                  </View>
                  <Text style={styles.pendingDetails}>
                    Requested: {pendingRequest.requestedWardName} · {pendingRequest.requestedUnitName}
                  </Text>
                  <Text style={styles.pendingSub}>
                    Submitted{' '}
                    {pendingRequest.createdAt
                      ? new Date(pendingRequest.createdAt).toLocaleDateString()
                      : 'recently'}{' '}
                    · Under admin review
                  </Text>
                </View>
              </GroupedCard>
            )}
          </View>
        ) : isAdmin ? (
          <View style={styles.sectionBlock}>
            <SectionHeader title="Administrator Account" />
            <GroupedCard>
              <ProfileInfoRow label="Role" value="Parish Administrator" />
              <ProfileInfoRow label="Church" value="Marth Mariam Forane Church, Thuruthy" />
              <ProfileInfoRow label="Status" value="Approved" statusTone="success" />
              <ProfileInfoRow label="Email" value={userData?.email || '-'} isLast />
            </GroupedCard>

            <AppButton
              label="Open Admin Console"
              icon="shield-checkmark-outline"
              onPress={() => router.push('/admin')}
              fullWidth
              style={styles.adminConsoleBtn}
            />
          </View>
        ) : null}

        {/* Family Members */}
        {familyData && (
          <View style={styles.sectionBlock}>
            <SectionHeader
              title="Family Members"
              count={familyData.members?.length || 0}
              rightLabel={canEdit ? '+ Add Member' : undefined}
              onRightPress={
                canEdit
                  ? () =>
                      router.push({
                        pathname: '/adminscreens/addmember',
                        params: {
                          familyId: familyDocId,
                          familyName: familyData?.familyName || '',
                        },
                      })
                  : undefined
              }
            />

            {!familyData.members || familyData.members.length === 0 ? (
              <GroupedCard style={styles.emptyMembersCard}>
                <Ionicons name="people-outline" size={24} color={Theme.colors.textMuted} />
                <Text style={styles.emptyMembersText}>No members added yet</Text>
              </GroupedCard>
            ) : (
              <GroupedCard>
                {familyData.members.map((member, index) => {
                  const isHead = /^head(\s+of\s+family)?$/i.test(String(member.role || '').trim());
                  const initial = member.fullName?.trim().charAt(0)?.toUpperCase() || '?';
                  const isLast = index === familyData.members.length - 1;
                  const isExpanded = expandedMember === index;
                  const hasExtra = Boolean(
                    member.baptismName || member.dob || member.marriageDate
                  );

                  return (
                    <View
                      key={member.id}
                      style={[!isLast && styles.memberRowDivider]}
                    >
                      <Pressable
                        onPress={() => setExpandedMember(isExpanded ? null : index)}
                        style={({ pressed }) => [
                          styles.memberRow,
                          pressed && { backgroundColor: Theme.colors.surfaceElevated },
                        ]}
                      >
                        {member.profilePhoto ? (
                          <Image
                            source={{ uri: member.profilePhoto }}
                            style={styles.memberPhoto}
                          />
                        ) : (
                          <View style={styles.memberAvatar}>
                            <Text style={styles.memberAvatarText}>{initial}</Text>
                          </View>
                        )}

                        <View style={styles.memberInfo}>
                          <View style={styles.memberNameRow}>
                            <Text style={styles.memberName} numberOfLines={1}>
                              {member.fullName}
                            </Text>
                            {isHead && (
                              <View style={styles.headPill}>
                                <Text style={styles.headPillText}>Head</Text>
                              </View>
                            )}
                          </View>

                          <Text style={styles.memberMeta} numberOfLines={1}>
                            {[member.role, member.occupation].filter(Boolean).join(' · ')}
                          </Text>

                          {member.dob ? (
                            <Text style={styles.memberDob} numberOfLines={1}>
                              DOB: {member.dob}
                            </Text>
                          ) : null}
                        </View>

                        {canEdit && (
                          <View style={styles.memberActions}>
                            <Pressable
                              onPress={() => openMemberForm('edit', index)}
                              style={({ pressed }) => [
                                styles.iconActionBtn,
                                pressed && styles.pressedOpacity,
                              ]}
                              accessibilityLabel={`Edit ${member.fullName}`}
                            >
                              <Ionicons
                                name="create-outline"
                                size={18}
                                color={Theme.colors.accent}
                              />
                            </Pressable>
                            <Pressable
                              onPress={() => deleteMember(index)}
                              style={({ pressed }) => [
                                styles.iconActionBtn,
                                pressed && styles.pressedOpacity,
                              ]}
                              accessibilityLabel={`Delete ${member.fullName}`}
                            >
                              <Ionicons
                                name="trash-outline"
                                size={18}
                                color={Theme.colors.danger}
                              />
                            </Pressable>
                          </View>
                        )}
                      </Pressable>

                      {isExpanded && hasExtra && (
                        <View style={styles.memberExpanded}>
                          {member.baptismName ? (
                            <ExpandRow label="Baptism Name" value={member.baptismName} />
                          ) : null}
                          {member.dob ? (
                            <ExpandRow label="Date of Birth" value={member.dob} tabular />
                          ) : null}
                          {member.marriageDate ? (
                            <ExpandRow
                              label="Marriage Date"
                              value={member.marriageDate}
                              tabular
                            />
                          ) : null}
                        </View>
                      )}
                    </View>
                  );
                })}
              </GroupedCard>
            )}
          </View>
        )}

        {/* Account Actions */}
        <View style={styles.sectionBlock}>
          <SectionHeader title="Account" />
          <GroupedCard>
            <ListRow
              title="Change Password"
              subtitle="Update your account password"
              icon="key-outline"
              iconColor={Theme.colors.accent}
              showChevron
              onPress={() => setShowPasswordModal(true)}
            />
            <ListRow
              title="Reset Password via Email"
              subtitle="Send a recovery link to your email"
              icon="mail-outline"
              iconColor="#6B9BD2"
              showChevron
              onPress={handleForgotPassword}
            />
            <ListRow
              title="Need Help"
              subtitle="Parish office & pastoral contacts"
              icon="help-circle-outline"
              iconColor={Theme.colors.success}
              showChevron
              onPress={() => router.push('/help')}
              isLast
            />
          </GroupedCard>
        </View>

        {/* Sign Out */}
        <View style={styles.signOutBlock}>
          <AppButton
            label="Sign Out"
            icon="log-out-outline"
            variant="danger"
            onPress={handleLogout}
            fullWidth
          />
        </View>
      </ScrollView>

      {/* ── Edit Family Modal ── */}
      <Modal
        visible={showEditModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowEditModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <KeyboardAvoidingView
            style={styles.modalKbd}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View
              style={[
                styles.modalSheet,
                { paddingBottom: Math.max(insets.bottom, Theme.spacing.lg) },
              ]}
            >
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Edit Family Details</Text>
                <Pressable
                  onPress={() => setShowEditModal(false)}
                  style={styles.modalCloseBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Close edit family modal"
                >
                  <Ionicons name="close" size={22} color={Theme.colors.textSecondary} />
                </Pressable>
              </View>

              <ScrollView
                style={styles.modalBody}
                contentContainerStyle={styles.modalBodyContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                <Text style={styles.modalLabel}>Family Name *</Text>
                <TextInput
                  style={styles.modalInput}
                  value={editFamilyName}
                  onChangeText={setEditFamilyName}
                  placeholder="Family Name"
                  placeholderTextColor={Theme.colors.textMuted}
                />

                <Text style={styles.modalLabel}>Phone 1</Text>
                <TextInput
                  style={[styles.modalInput, styles.tabularInput]}
                  value={editPhone1}
                  onChangeText={setEditPhone1}
                  placeholder="Phone 1"
                  placeholderTextColor={Theme.colors.textMuted}
                  keyboardType="phone-pad"
                />

                <Text style={styles.modalLabel}>Phone 2</Text>
                <TextInput
                  style={[styles.modalInput, styles.tabularInput]}
                  value={editPhone2}
                  onChangeText={setEditPhone2}
                  placeholder="Phone 2 (optional)"
                  placeholderTextColor={Theme.colors.textMuted}
                  keyboardType="phone-pad"
                />

                <Text style={styles.modalLabel}>Email</Text>
                <TextInput
                  style={styles.modalInput}
                  value={editEmail}
                  onChangeText={setEditEmail}
                  placeholder="Email (optional)"
                  placeholderTextColor={Theme.colors.textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </ScrollView>

              <View style={styles.modalFooter}>
                <AppButton
                  label="Cancel"
                  variant="secondary"
                  onPress={() => setShowEditModal(false)}
                  style={styles.modalFooterBtn}
                />
                <AppButton
                  label="Save"
                  onPress={handleSaveDetails}
                  loading={savingDetails}
                  disabled={savingDetails}
                  style={styles.modalFooterBtn}
                />
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* ── Add/Edit Member Modal ── */}
      <Modal
        visible={showMemberModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowMemberModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <KeyboardAvoidingView
            style={styles.modalKbd}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View
              style={[
                styles.modalSheet,
                { paddingBottom: Math.max(insets.bottom, Theme.spacing.lg) },
              ]}
            >
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>
                  {memberMode === 'edit' ? 'Edit Member' : 'Add Member'}
                </Text>
                <Pressable
                  onPress={() => setShowMemberModal(false)}
                  style={styles.modalCloseBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Close member modal"
                >
                  <Ionicons name="close" size={22} color={Theme.colors.textSecondary} />
                </Pressable>
              </View>

              <ScrollView
                style={styles.modalBody}
                contentContainerStyle={styles.modalBodyContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                <View style={styles.memberPickerWrap}>
                  <Pressable
                    onPress={pickMemberPhoto}
                    disabled={uploadingMemberPhoto}
                    style={({ pressed }) => [
                      styles.memberPhotoBtn,
                      pressed && styles.pressedOpacity,
                    ]}
                  >
                    {uploadingMemberPhoto ? (
                      <ActivityIndicator color={Theme.colors.accent} />
                    ) : memberForm.profilePhoto ? (
                      <Image
                        source={{ uri: memberForm.profilePhoto }}
                        style={styles.memberPhotoPreview}
                      />
                    ) : (
                      <View style={styles.memberPhotoEmpty}>
                        <Ionicons
                          name="camera-outline"
                          size={24}
                          color={Theme.colors.accent}
                        />
                        <Text style={styles.memberPhotoLabel}>Add Photo</Text>
                      </View>
                    )}
                  </Pressable>
                </View>

                <Text style={styles.modalLabel}>Full Name *</Text>
                <TextInput
                  style={styles.modalInput}
                  value={memberForm.fullName}
                  onChangeText={value =>
                    setMemberForm(prev => ({ ...prev, fullName: value }))
                  }
                  placeholder="Full Name"
                  placeholderTextColor={Theme.colors.textMuted}
                />

                <Text style={styles.modalLabel}>Baptism Name</Text>
                <TextInput
                  style={styles.modalInput}
                  value={memberForm.baptismName}
                  onChangeText={value =>
                    setMemberForm(prev => ({ ...prev, baptismName: value }))
                  }
                  placeholder="Baptism Name"
                  placeholderTextColor={Theme.colors.textMuted}
                />

                <Text style={styles.modalLabel}>Role *</Text>
                <View style={styles.chipsWrap}>
                  {ROLES.map(role => {
                    const selected = memberForm.role === role;
                    return (
                      <Pressable
                        key={role}
                        onPress={() =>
                          setMemberForm(prev => ({ ...prev, role }))
                        }
                        style={({ pressed }) => [
                          styles.chipBtn,
                          selected && styles.chipBtnSelected,
                          pressed && styles.pressedOpacity,
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipBtnText,
                            selected && styles.chipBtnTextSelected,
                          ]}
                        >
                          {role}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.modalLabel}>Occupation</Text>
                <TextInput
                  style={styles.modalInput}
                  value={memberForm.occupation}
                  onChangeText={value =>
                    setMemberForm(prev => ({ ...prev, occupation: value }))
                  }
                  placeholder="e.g. Engineer / Studying - Class 10"
                  placeholderTextColor={Theme.colors.textMuted}
                />

                <Text style={styles.modalLabel}>Date of Birth</Text>
                <TextInput
                  style={[styles.modalInput, styles.tabularInput]}
                  value={memberForm.dob}
                  onChangeText={value =>
                    setMemberForm(prev => ({ ...prev, dob: value }))
                  }
                  placeholder="e.g. 15 Jan 1975"
                  placeholderTextColor={Theme.colors.textMuted}
                />

                <Text style={styles.modalLabel}>Marriage Date</Text>
                <TextInput
                  style={[styles.modalInput, styles.tabularInput]}
                  value={memberForm.marriageDate}
                  onChangeText={value =>
                    setMemberForm(prev => ({ ...prev, marriageDate: value }))
                  }
                  placeholder="e.g. 20 May 2000 (optional)"
                  placeholderTextColor={Theme.colors.textMuted}
                />
              </ScrollView>

              <View style={styles.modalFooter}>
                <AppButton
                  label="Cancel"
                  variant="secondary"
                  onPress={() => setShowMemberModal(false)}
                  style={styles.modalFooterBtn}
                />
                <AppButton
                  label="Save"
                  onPress={saveMember}
                  loading={savingMember}
                  disabled={savingMember}
                  style={styles.modalFooterBtn}
                />
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* ── Ward / Unit Change Modal ── */}
      <Modal
        visible={showLocationModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowLocationModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <KeyboardAvoidingView
            style={styles.modalKbd}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View
              style={[
                styles.modalSheet,
                { paddingBottom: Math.max(insets.bottom, Theme.spacing.lg) },
              ]}
            >
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Change Ward / Unit</Text>
                <Pressable
                  onPress={() => setShowLocationModal(false)}
                  style={styles.modalCloseBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Close location request modal"
                >
                  <Ionicons name="close" size={22} color={Theme.colors.textSecondary} />
                </Pressable>
              </View>

              <ScrollView
                style={styles.modalBody}
                contentContainerStyle={styles.modalBodyContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                <Text style={styles.modalLabel}>Current Location</Text>
                <View style={styles.currentLocBox}>
                  <Ionicons name="location-outline" size={18} color={Theme.colors.accent} />
                  <Text style={styles.currentLocText}>
                    {familyData?.wardName || '-'} · {familyData?.unitName || '-'}
                  </Text>
                </View>

                <Text style={styles.modalLabel}>Select New Ward *</Text>
                {loadingWards ? (
                  <View style={styles.inlineLoader}>
                    <ActivityIndicator color={Theme.colors.accent} />
                  </View>
                ) : (
                  <View style={styles.chipsWrap}>
                    {wards.map((ward) => {
                      const selected = selectedWardId === ward.id;
                      return (
                        <Pressable
                          key={ward.id}
                          onPress={() => {
                            setSelectedWardId(ward.id);
                            setSelectedWardName(ward.name);
                            setSelectedUnitId('');
                            setSelectedUnitName('');
                            setUnits([]);
                            fetchUnitsForRequest(ward.id);
                          }}
                          style={({ pressed }) => [
                            styles.chipBtn,
                            selected && styles.chipBtnSelected,
                            pressed && styles.pressedOpacity,
                          ]}
                        >
                          <Text
                            style={[
                              styles.chipBtnText,
                              selected && styles.chipBtnTextSelected,
                            ]}
                          >
                            {ward.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}

                {selectedWardId ? (
                  <>
                    <Text style={styles.modalLabel}>Select New Unit *</Text>
                    {loadingUnits ? (
                      <View style={styles.inlineLoader}>
                        <ActivityIndicator color={Theme.colors.accent} />
                      </View>
                    ) : units.length === 0 ? (
                      <Text style={styles.noUnitsText}>
                        No units found for this ward.
                      </Text>
                    ) : (
                      <View style={styles.chipsWrap}>
                        {units.map((unit) => {
                          const selected = selectedUnitId === unit.id;
                          return (
                            <Pressable
                              key={unit.id}
                              onPress={() => {
                                setSelectedUnitId(unit.id);
                                setSelectedUnitName(unit.name);
                              }}
                              style={({ pressed }) => [
                                styles.chipBtn,
                                selected && styles.chipBtnSelected,
                                pressed && styles.pressedOpacity,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.chipBtnText,
                                  selected && styles.chipBtnTextSelected,
                                ]}
                              >
                                {unit.name}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    )}
                  </>
                ) : null}

                <View style={styles.approvalNotice}>
                  <Ionicons
                    name="information-circle-outline"
                    size={18}
                    color={Theme.colors.accent}
                  />
                  <Text style={styles.approvalNoticeText}>
                    Ward and unit changes require approval from a parish administrator.
                  </Text>
                </View>
              </ScrollView>

              <View style={styles.modalFooter}>
                <AppButton
                  label="Cancel"
                  variant="secondary"
                  onPress={() => setShowLocationModal(false)}
                  style={styles.modalFooterBtn}
                />
                <AppButton
                  label="Submit Request"
                  onPress={submitLocationRequest}
                  loading={submittingLocationRequest}
                  disabled={submittingLocationRequest}
                  style={styles.modalFooterBtn}
                />
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* ── Change Password Modal ── */}
      <Modal
        visible={showPasswordModal}
        animationType="slide"
        transparent
        onRequestClose={() => {
          setShowPasswordModal(false);
          setCurrentPassword('');
          setNewPassword('');
          setConfirmPassword('');
        }}
      >
        <View style={styles.modalBackdrop}>
          <KeyboardAvoidingView
            style={styles.modalKbd}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View
              style={[
                styles.modalSheet,
                { paddingBottom: Math.max(insets.bottom, Theme.spacing.lg) },
              ]}
            >
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Change Password</Text>
                <Pressable
                  onPress={() => {
                    setShowPasswordModal(false);
                    setCurrentPassword('');
                    setNewPassword('');
                    setConfirmPassword('');
                  }}
                  style={styles.modalCloseBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Close password modal"
                >
                  <Ionicons name="close" size={22} color={Theme.colors.textSecondary} />
                </Pressable>
              </View>

              <ScrollView
                style={styles.modalBody}
                contentContainerStyle={styles.modalBodyContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                <Text style={styles.modalLabel}>Current Password</Text>
                <TextInput
                  style={styles.modalInput}
                  value={currentPassword}
                  onChangeText={setCurrentPassword}
                  placeholder="Current password"
                  placeholderTextColor={Theme.colors.textMuted}
                  secureTextEntry
                />

                <Text style={styles.modalLabel}>New Password</Text>
                <TextInput
                  style={styles.modalInput}
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder="New password (min 6 characters)"
                  placeholderTextColor={Theme.colors.textMuted}
                  secureTextEntry
                />

                <Text style={styles.modalLabel}>Confirm New Password</Text>
                <TextInput
                  style={styles.modalInput}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="Confirm new password"
                  placeholderTextColor={Theme.colors.textMuted}
                  secureTextEntry
                />

                <Pressable
                  onPress={handleForgotPassword}
                  style={({ pressed }) => [
                    styles.forgotLinkBtn,
                    pressed && styles.pressedOpacity,
                  ]}
                >
                  <Text style={styles.forgotLinkText}>
                    Forgot password? Send reset email
                  </Text>
                </Pressable>
              </ScrollView>

              <View style={styles.modalFooter}>
                <AppButton
                  label="Cancel"
                  variant="secondary"
                  onPress={() => {
                    setShowPasswordModal(false);
                    setCurrentPassword('');
                    setNewPassword('');
                    setConfirmPassword('');
                  }}
                  style={styles.modalFooterBtn}
                />
                <AppButton
                  label="Save Password"
                  onPress={handleChangePassword}
                  loading={changingPassword}
                  disabled={changingPassword}
                  style={styles.modalFooterBtn}
                />
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* ── Quick-Look Profile Photo Lightbox ── */}
      <Modal
        visible={photoPreviewVisible}
        animationType="fade"
        transparent
        onRequestClose={() => setPhotoPreviewVisible(false)}
      >
        <View style={styles.lightboxBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setPhotoPreviewVisible(false)}
            accessibilityRole="button"
            accessibilityLabel="Close photo preview"
          />

          <Pressable
            onPress={() => setPhotoPreviewVisible(false)}
            style={({ pressed }) => [
              styles.lightboxCloseBtn,
              { top: Math.max(insets.top, Theme.spacing.md) + Theme.spacing.sm },
              pressed && styles.pressedOpacity,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Close photo viewer"
          >
            <Ionicons name="close" size={22} color="#F4F1EA" />
          </Pressable>

          <View style={styles.lightboxContent} pointerEvents="box-none">
            <View
              style={[
                styles.lightboxFrame,
                {
                  width: Math.min(screenWidth - 48, 320),
                  height: Math.min(screenWidth - 48, 320),
                },
              ]}
            >
              {avatarUri ? (
                <Image
                  source={{ uri: avatarUri }}
                  style={styles.lightboxImage}
                  resizeMode="cover"
                />
              ) : (
                <View style={styles.lightboxEmpty}>
                  <Text style={styles.lightboxInitial}>{displayInitial}</Text>
                  <Text style={styles.lightboxEmptyCaption}>No photo uploaded yet</Text>
                </View>
              )}
            </View>

            <Pressable
              onPress={() => {
                setPhotoPreviewVisible(false);
                handleChangeFamilyPhoto();
              }}
              style={({ pressed }) => [
                styles.lightboxChangeBtn,
                pressed && styles.pressedOpacity,
              ]}
              accessibilityRole="button"
              accessibilityLabel={avatarUri ? 'Change Photo' : 'Upload Photo'}
            >
              <Ionicons name="camera-outline" size={18} color="#F4F1EA" />
              <Text style={styles.lightboxChangeBtnText}>
                {avatarUri ? 'Change Photo' : 'Upload Photo'}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ─── Helper Row Components ────────────────────
function ProfileInfoRow({
  label,
  value,
  isLast,
  tabular,
  statusTone,
}: {
  label: string;
  value: string;
  isLast?: boolean;
  tabular?: boolean;
  statusTone?: 'success' | 'accent';
}) {
  return (
    <View style={[helperStyles.row, !isLast && helperStyles.rowBorder]}>
      <Text style={helperStyles.label}>{label}</Text>
      {statusTone ? (
        <View
          style={[
            helperStyles.statusPill,
            statusTone === 'success'
              ? { backgroundColor: Theme.colors.successSoft }
              : { backgroundColor: Theme.colors.accentSoft },
          ]}
        >
          <Text
            style={[
              helperStyles.statusPillText,
              statusTone === 'success'
                ? { color: Theme.colors.success }
                : { color: Theme.colors.accent },
            ]}
          >
            {value || '-'}
          </Text>
        </View>
      ) : (
        <Text
          style={[helperStyles.value, tabular && helperStyles.tabular]}
          numberOfLines={2}
        >
          {value || '-'}
        </Text>
      )}
    </View>
  );
}

function ExpandRow({
  label,
  value,
  tabular,
}: {
  label: string;
  value: string;
  tabular?: boolean;
}) {
  return (
    <View style={helperStyles.expandRow}>
      <Text style={helperStyles.expandLabel}>{label}</Text>
      <Text style={[helperStyles.expandValue, tabular && helperStyles.tabular]}>
        {value}
      </Text>
    </View>
  );
}

const helperStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingHorizontal: Theme.spacing.lg,
    paddingVertical: Theme.spacing.sm,
    gap: Theme.spacing.md,
  },
  rowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.colors.border,
  },
  label: {
    color: Theme.colors.textSecondary,
    fontSize: 14,
    fontWeight: '500',
  },
  value: {
    color: Theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: '500',
    flex: 1,
    textAlign: 'right',
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Theme.radius.full,
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  expandRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 5,
    gap: Theme.spacing.md,
  },
  expandLabel: {
    color: Theme.colors.textMuted,
    fontSize: 13,
  },
  expandValue: {
    color: Theme.colors.textSecondary,
    fontSize: 13,
    textAlign: 'right',
  },
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Theme.colors.bg,
  },
  flex: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Theme.colors.bg,
  },
  scrollContent: {
    paddingHorizontal: Theme.spacing.lg,
  },
  topHeader: {
    paddingBottom: Theme.spacing.md,
  },
  topEyebrow: {
    color: Theme.colors.accent,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.1,
    marginBottom: 2,
  },
  topTitle: {
    color: Theme.colors.textPrimary,
    fontSize: 28,
    fontWeight: '600',
    letterSpacing: -0.4,
  },
  identityCard: {
    padding: Theme.spacing.lg,
    marginBottom: Theme.spacing.lg,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Theme.spacing.lg,
  },
  avatarHitArea: {
    width: 84,
    height: 84,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarTouch: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  avatarImage: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 1,
    borderColor: Theme.colors.borderStrong,
  },
  avatarFallback: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    color: Theme.colors.accent,
    fontSize: 28,
    fontWeight: '600',
  },
  cameraHitTarget: {
    position: 'absolute',
    bottom: -6,
    right: -6,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityTextCol: {
    flex: 1,
  },
  identityName: {
    color: Theme.colors.textPrimary,
    fontSize: 19,
    fontWeight: '600',
    lineHeight: 24,
  },
  identityChurch: {
    color: Theme.colors.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  identityEmail: {
    color: Theme.colors.textMuted,
    fontSize: 13,
    marginTop: 2,
  },
  locationPill: {
    alignSelf: 'flex-start',
    marginTop: Theme.spacing.sm,
    backgroundColor: Theme.colors.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Theme.radius.full,
  },
  locationPillText: {
    color: Theme.colors.accent,
    fontSize: 12,
    fontWeight: '600',
  },
  inlineLoader: {
    paddingVertical: Theme.spacing.lg,
    alignItems: 'center',
  },
  sectionBlock: {
    marginBottom: Theme.spacing.xl,
  },
  adminConsoleBtn: {
    marginTop: Theme.spacing.md,
  },
  pendingBanner: {
    marginTop: Theme.spacing.md,
    padding: Theme.spacing.lg,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Theme.spacing.md,
  },
  pendingIconWell: {
    width: 38,
    height: 38,
    borderRadius: Theme.radius.md,
    backgroundColor: Theme.colors.warningSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingTextCol: {
    flex: 1,
  },
  pendingTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Theme.spacing.sm,
    marginBottom: 4,
  },
  pendingTitle: {
    color: Theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    flex: 1,
  },
  pendingBadge: {
    backgroundColor: Theme.colors.warningSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Theme.radius.full,
  },
  pendingBadgeText: {
    color: Theme.colors.warning,
    fontSize: 11,
    fontWeight: '600',
  },
  pendingDetails: {
    color: Theme.colors.textSecondary,
    fontSize: 13,
    marginBottom: 2,
  },
  pendingSub: {
    color: Theme.colors.textMuted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  emptyMembersCard: {
    padding: Theme.spacing.xl,
    alignItems: 'center',
    gap: Theme.spacing.sm,
  },
  emptyMembersText: {
    color: Theme.colors.textSecondary,
    fontSize: 14,
  },
  memberRowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.colors.border,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Theme.spacing.lg,
    paddingVertical: Theme.spacing.md,
    gap: Theme.spacing.md,
  },
  memberPhoto: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  memberAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberAvatarText: {
    color: Theme.colors.accent,
    fontSize: 16,
    fontWeight: '600',
  },
  memberInfo: {
    flex: 1,
  },
  memberNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Theme.spacing.sm,
  },
  memberName: {
    color: Theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    flexShrink: 1,
  },
  headPill: {
    backgroundColor: Theme.colors.accentSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Theme.radius.full,
  },
  headPillText: {
    color: Theme.colors.accent,
    fontSize: 11,
    fontWeight: '600',
  },
  memberMeta: {
    color: Theme.colors.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  memberDob: {
    color: Theme.colors.textMuted,
    fontSize: 12,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  memberActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconActionBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberExpanded: {
    paddingHorizontal: Theme.spacing.lg,
    paddingBottom: Theme.spacing.md,
    paddingTop: Theme.spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Theme.colors.border,
    backgroundColor: Theme.colors.surfaceSubtle,
  },
  signOutBlock: {
    marginTop: Theme.spacing.xs,
  },
  pressedOpacity: {
    opacity: 0.72,
  },

  // Modals
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'flex-end',
  },
  modalKbd: {
    maxHeight: '90%',
    width: '100%',
  },
  modalSheet: {
    backgroundColor: Theme.colors.surface,
    borderTopLeftRadius: Theme.radius.xl,
    borderTopRightRadius: Theme.radius.xl,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: Theme.colors.borderStrong,
    maxHeight: '100%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: Theme.spacing.lg,
    paddingRight: Theme.spacing.sm,
    paddingVertical: Theme.spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.colors.border,
  },
  modalTitle: {
    color: Theme.colors.textPrimary,
    fontSize: 18,
    fontWeight: '600',
  },
  modalCloseBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: {
    flexGrow: 0,
  },
  modalBodyContent: {
    padding: Theme.spacing.lg,
  },
  modalLabel: {
    color: Theme.colors.textSecondary,
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 6,
  },
  modalInput: {
    minHeight: 48,
    backgroundColor: Theme.colors.surfaceElevated,
    borderRadius: Theme.radius.md,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    paddingHorizontal: Theme.spacing.md,
    color: Theme.colors.textPrimary,
    fontSize: 15,
    marginBottom: Theme.spacing.md,
  },
  tabularInput: {
    fontVariant: ['tabular-nums'],
  },
  modalFooter: {
    flexDirection: 'row',
    gap: Theme.spacing.md,
    paddingHorizontal: Theme.spacing.lg,
    paddingTop: Theme.spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Theme.colors.border,
  },
  modalFooterBtn: {
    flex: 1,
  },
  memberPickerWrap: {
    alignItems: 'center',
    marginBottom: Theme.spacing.lg,
  },
  memberPhotoBtn: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  memberPhotoPreview: {
    width: 88,
    height: 88,
  },
  memberPhotoEmpty: {
    alignItems: 'center',
    gap: 4,
  },
  memberPhotoLabel: {
    color: Theme.colors.textSecondary,
    fontSize: 11,
    fontWeight: '500',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Theme.spacing.sm,
    marginBottom: Theme.spacing.md,
  },
  chipBtn: {
    minHeight: 44,
    paddingHorizontal: Theme.spacing.md,
    borderRadius: Theme.radius.md,
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipBtnSelected: {
    backgroundColor: Theme.colors.accentSoft,
    borderColor: Theme.colors.accent,
  },
  chipBtnText: {
    color: Theme.colors.textSecondary,
    fontSize: 14,
    fontWeight: '500',
  },
  chipBtnTextSelected: {
    color: Theme.colors.accent,
    fontWeight: '600',
  },
  currentLocBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Theme.spacing.sm,
    backgroundColor: Theme.colors.surfaceElevated,
    borderRadius: Theme.radius.md,
    borderWidth: 1,
    borderColor: Theme.colors.border,
    padding: Theme.spacing.md,
    marginBottom: Theme.spacing.md,
  },
  currentLocText: {
    color: Theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: '500',
    flex: 1,
  },
  noUnitsText: {
    color: Theme.colors.textMuted,
    fontSize: 14,
    marginBottom: Theme.spacing.md,
  },
  approvalNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Theme.spacing.sm,
    backgroundColor: Theme.colors.accentSoft,
    borderRadius: Theme.radius.md,
    padding: Theme.spacing.md,
    marginTop: Theme.spacing.xs,
  },
  approvalNoticeText: {
    color: Theme.colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    flex: 1,
  },
  forgotLinkBtn: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Theme.spacing.xs,
  },
  forgotLinkText: {
    color: Theme.colors.accent,
    fontSize: 14,
    fontWeight: '600',
  },
  lightboxBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(8, 10, 14, 0.94)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  lightboxCloseBtn: {
    position: 'absolute',
    right: Theme.spacing.lg,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(244, 241, 234, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(244, 241, 234, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  lightboxContent: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Theme.spacing.xl,
  },
  lightboxFrame: {
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: Theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: 'rgba(244, 241, 234, 0.16)',
  },
  lightboxImage: {
    width: '100%',
    height: '100%',
  },
  lightboxEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Theme.spacing.xl,
    gap: Theme.spacing.md,
  },
  lightboxInitial: {
    color: Theme.colors.accent,
    fontSize: 72,
    fontWeight: '600',
  },
  lightboxEmptyCaption: {
    color: Theme.colors.textSecondary,
    fontSize: 14,
    fontWeight: '500',
  },
  lightboxChangeBtn: {
    marginTop: 24,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(244, 241, 234, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(244, 241, 234, 0.22)',
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 999,
  },
  lightboxChangeBtnText: {
    color: '#F4F1EA',
    fontSize: 15,
    fontWeight: '600',
  },
});
