import { StyleSheet, Text, View, ScrollView, ActivityIndicator, Image } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useState, useEffect } from 'react';
import { doc, getDoc ,getDocs,collection,query,where} from 'firebase/firestore';
import { db } from '../firebaseConfig';

export default function FamilyDetailScreen() {
  const { familyId } = useLocalSearchParams();
  const [family, setFamily] = useState<any>(null);
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchFamily();
  }, []);

  async function fetchFamily() {
    try {
      const id = Array.isArray(familyId) ? familyId[0] : familyId;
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

     const membersData = membersSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
    }));
    setMembers(membersData);

    } catch (error) {
      console.log('Error:', error);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return <ActivityIndicator size="large" color="#1a4c8b" style={{ marginTop: 100 }} />;
  }

  if (!family) {
    return (
      <View style={styles.center}>
        <Text>Family not found</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>

      {/* Header */}
      {/* Header */}
<View style={styles.header}>
  {family.photoUrl ? (
    <Image 
      source={{ uri: family.photoUrl }} 
      style={styles.photo}
    />
  ) : (
    <View style={styles.photoPlaceholder}>
      <Text style={styles.photoEmoji}>📷</Text>
    </View>
  )}
  <Text style={styles.houseName}>{family.houseName}</Text>
  <Text style={styles.familyName}>{family.familyName}</Text>
</View>

      {/* Contact */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Contact Details</Text>
        <View style={styles.contactCard}>
          <View style={styles.contactRow}>
            <Text style={styles.contactLabel}>📞 Phone 1</Text>
            <Text style={styles.contactValue}>{family.phone1}</Text>
          </View>
          {family.phone2 ? (
            <View style={styles.contactRow}>
              <Text style={styles.contactLabel}>📞 Phone 2</Text>
              <Text style={styles.contactValue}>{family.phone2}</Text>
            </View>
          ) : null}
          {family.email ? (
            <View style={styles.contactRow}>
              <Text style={styles.contactLabel}>✉️ Email</Text>
              <Text style={styles.contactValue}>{family.email}</Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* Members Table */}
      { members.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Family Members</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={true}>
            <View>
              <View style={styles.tableHeader}>
                <Text style={[styles.tableHeaderCell, styles.nameCol]}>Full Name</Text>
                <Text style={[styles.tableHeaderCell, styles.smallCol]}>Baptism Name</Text>
                <Text style={[styles.tableHeaderCell, styles.smallCol]}>Role</Text>
                <Text style={[styles.tableHeaderCell, styles.medCol]}>Occupation</Text>
                <Text style={[styles.tableHeaderCell, styles.smallCol]}>Date of Birth</Text>
                <Text style={[styles.tableHeaderCell, styles.smallCol]}>Marriage Date</Text>
              </View>
              {members.map((member: any, index: number) => (
                <View
                  key={member.id}
                  style={[styles.tableRow, index % 2 === 0 ? styles.rowEven : styles.rowOdd]}
                >
                  <Text style={[styles.tableCell, styles.nameCol]}>{member.fullName}</Text>
                  <Text style={[styles.tableCell, styles.smallCol]}>{member.baptismName || '-'}</Text>
                  <Text style={[styles.tableCell, styles.smallCol]}>{member.role}</Text>
                  <Text style={[styles.tableCell, styles.medCol]}>{member.occupation || '-'}</Text>
                  <Text style={[styles.tableCell, styles.smallCol]}>{member.dob || '-'}</Text>
                  <Text style={[styles.tableCell, styles.smallCol]}>{member.marriageDate || '-'}</Text>
                </View>
              ))}
            </View>
          </ScrollView>
        </View>
      )}

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#eef6ff' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { backgroundColor: '#1a4c8b', padding: 25, alignItems: 'center' },
  photoPlaceholder: { width: 100, height: 100, borderRadius: 50, backgroundColor: '#2e6db4', justifyContent: 'center', alignItems: 'center', borderWidth: 3, borderColor: 'white', marginBottom: 12 },
  photo: { width: 100, height: 100, borderRadius: 50, borderWidth: 3, borderColor: 'white', marginBottom: 12 },
  photoEmoji: { fontSize: 40 },
  houseName: { color: 'white', fontSize: 22, fontWeight: 'bold' },
  familyName: { color: '#cce0ff', fontSize: 15, marginTop: 4 },
  section: { margin: 15 },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#1a4c8b', marginBottom: 10 },
  contactCard: { backgroundColor: 'white', borderRadius: 10, padding: 15, elevation: 2, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 4 },
  contactRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  contactLabel: { fontSize: 14, color: '#555', fontWeight: '600' },
  contactValue: { fontSize: 14, color: '#333' },
  tableHeader: { flexDirection: 'row', backgroundColor: '#1a4c8b', paddingVertical: 10, borderRadius: 8, marginBottom: 2 },
  tableHeaderCell: { color: 'white', fontWeight: 'bold', fontSize: 13, paddingHorizontal: 10, textAlign: 'center' },
  tableRow: { flexDirection: 'row', paddingVertical: 10, borderRadius: 4, marginBottom: 2 },
  rowEven: { backgroundColor: 'white' },
  rowOdd: { backgroundColor: '#eef3fb' },
  tableCell: { fontSize: 13, color: '#333', paddingHorizontal: 10, textAlign: 'center' },
  nameCol: { width: 160 },
  smallCol: { width: 120 },
  medCol: { width: 180 },
});