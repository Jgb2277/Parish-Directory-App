# Client Handover & Admin Operations Guide
**Marth Mariam Forane Church — Parish Directory App**

---

## 1. Master Account Registry

| System / Service | Account / Project Identifier | Purpose |
|---|---|---|
| **App Administrator Login** | `admin@marthmariam.com` | Full Admin Console access (approvals, directory CRUD, notices, officials, contacts) |
| **Firebase Project** | `marthmariamchurch-28927` | Authentication, Cloud Firestore database, Security Rules & Indexes |
| **Default Church ID** | `thuruthy-marth-mariam` | Primary `churchId` scope used across all parish collections |
| **Cloudinary Cloud** | `u63qo6fd` | Family, member, and church official portrait hosting & CDN |
| **Expo / EAS Account** | `@jgb2277/marthmariamchurch` | Mobile builds (`com.marthmariamchurch.directory`) & App Store / Play Store updates |
| **GitHub Repository** | `Jgb2277/Parish-Directory-App` | Source code version control and release history |

> **Security Note:** Never store passwords or API secrets inside source code or documentation. Keep Firebase, Cloudinary, Apple Developer, Google Play Console, and Expo credentials in the parish's secure password manager.

---

## 2. Pre-Launch Setup Sequence

Follow this exact order when configuring or seeding a fresh environment so dependent dropdowns work cleanly for parishioners:

1. **Add Wards** (`Admin Console -> Add New Ward`)
   - Create numbered wards (`Ward 1`, `Ward 2`, ...).
2. **Add Units** (`Admin Console -> Add New Unit`)
   - Select the parent Ward and enter the Unit number (`1`, `2`, ... — automatically saved as `Unit 1`, `Unit 2`, etc.).
3. **Add Church Officials** (`Admin Console -> Manage Church Officials`)
   - Add the Vicar, Assistant Vicar, Kaikaranmar / Trustees, and Secretary with photos, designations, and phone numbers.
4. **Add Help Contacts** (`Admin Console -> Manage Help Contacts`)
   - Add the **Parish Office** contact first (`order: 1`) so it appears as the featured primary contact on the **Need Help?** screen, followed by pastoral/emergency contacts.
5. **Configure Mass Timings** (`Admin Console -> Manage Mass Timings`)
   - Add Sunday through Saturday liturgy times and languages (`Malayalam`, `English`, `Latin`).
6. **Pre-seed Existing Families** (`Admin Console -> Add New Family` & `+ Add Member`)
   - Pre-adding major families allows joining family members during signup to find their family in the **Family Name** autocomplete suggestions and link automatically.
   - Opening the **Admin Console** automatically backfills pre-existing families into `familyDirectoryIndex` so they appear in registration suggestions.

---

## 3. Daily & Weekly Admin Workflows

### A. Approving or Rejecting New Registrations
1. Open **Profile -> Open Admin Console** (or the Admin button on Home).
2. Review cards under **Pending Registrations**:
   - **Email Verified** (green pill): User has clicked the verification link in their inbox. Ready to approve.
   - **Email Unverified** (amber pill): User has not yet verified their email address. You may wait for them to verify or approve manually if confirmed in person.
3. Tap **Approve** once (the button disables and shows `Approving...` while linking/creating the family, adding the member record, and updating status to `approved`).
4. If an application is invalid or from an unknown person, tap **Reject**. Rejected users cannot enter the directory, and if needed they can later re-apply from the Request Access screen using the same email and password.

### B. Reviewing Ward / Unit Change Requests
1. Check **Ward & Unit Change Requests** in the **Admin Console**.
2. Verify the transfer (`Current Ward — Unit -> Requested Ward — Unit`).
3. Tap **Approve** to update the Family, User profile, and public `familyDirectoryIndex` automatically, or **Reject** to decline without changing their directory location.

### C. Managing Families & Adding Members
- **Parishioners** can add/edit their own family details, upload a family/profile photo (tap photo to preview full-screen or tap camera badge to upload), and manage their own family members from **Profile**.
- **Admins** can add members from **Manage / Delete Data -> Families -> + Add Member**, or remove an individual member directly inside **Directory -> Ward -> Unit -> Family Detail** via the member row delete icon.

### D. Posting Parish Content
- **Announcements & Death Notices:** Post from **Announcements -> + Post** or **Admin Console -> Post Announcement**. Select **General** for parish notices or **Death Notice** (includes Deceased Person Name) for bereavement notices.
- **Events:** Schedule feasts, retreats, and meetings via **Events -> + Add** or **Admin Console -> Add Event**.
- **Mass Timings:** Update or remove a day's schedule from **Mass Timings -> Edit** or **Admin Console -> Manage Mass Timings**.

### E. Safe Cascade-Protected Deletion
- Open **Admin Console -> Manage / Delete Data**:
  - **Wards:** Protected from deletion if any Units or Families still belong to the ward.
  - **Units:** Protected from deletion if any Families still belong to the unit.
  - **Families:** If a family has 0 members, tapping **Delete** removes it directly. If it has 1 or more registered members, the app displays **"Delete Family & Members?"** clearly listing the member count; confirming **Delete All** removes all member records, the family document, and its `familyDirectoryIndex` entry cleanly.

---

## 4. Parishioner Launch-Day Rollout Message

Share the message below on church WhatsApp groups or Sunday bulletin announcements on launch day:

> **Marth Mariam Forane Church, Thuruthy — Parish Directory App**
>
> Our official Parish Directory App is now live! Browse parish families, mass timings, upcoming events, announcements, and parish office contacts from your phone.
>
> **How to Register:**
> 1. Open the app and tap **Request Access**.
> 2. **Important for Launch Day:** Please use **mobile data** (4G/5G) instead of shared church Wi-Fi when creating your account so everyone can register smoothly without hitting network limits.
> 3. Start typing your **Family Name** — if your family is already listed, tap it to auto-fill your Ward and Unit.
> 4. Check your **email inbox (and Spam/Junk folder)**, tap the verification link, then tap **"I've Verified My Email"** in the app.
> 5. Once verified, a Parish Administrator will approve your access request shortly.

---

## 5. Quarterly Backup & Leadership Handover Protocol

Perform the following checklist every **3 months** or whenever parish trustees / vicar leadership changes:

1. **Firestore Backup Export:**
   - Open Firebase Console (`marthmariamchurch-28927`) or run an authenticated `gcloud firestore export` to Google Cloud Storage / archive JSON export of `wards`, `units`, `families`, `members`, `users`, `churchOfficials`, `helpContacts`, `masstimings`, `events`, and `announcements`.
2. **Audit Admin & Official Roles:**
   - Verify active `role === 'admin'` users in Firebase Auth / Firestore `users` collection and update **Manage Church Officials** & **Manage Help Contacts** whenever new trustees, secretaries, or clergy take office.
3. **Check Free-Tier Usage:**
   - Inspect **Firebase Console -> Usage and billing** (Firestore reads/writes vs. `50k`/`20k` daily free limits, storage vs. `1 GiB`) and **Cloudinary Console (`u63qo6fd`)** monthly credit usage (`25` credits/month).
4. **Repository & Build Verification:**
   - Pull latest `main` from `Jgb2277/Parish-Directory-App`, run `npx tsc --noEmit` and `npm test`, and confirm all checks pass before issuing any new store build via `@jgb2277/marthmariamchurch`.
