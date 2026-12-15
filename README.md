# Marth Mariam Forane Church — Parish Directory App

Official mobile parish directory and community portal for **Marth Mariam Forane Church, Thuruthy** (`com.marthmariamchurch.directory`).

Built to help parishioners quickly browse wards, units, families, members, mass timings, parish events, announcements, and pastoral contacts, while giving Parish Administrators secure tools to verify signups and maintain parish records.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Mobile Framework | React Native `0.88.1` + Expo SDK `58` (`expo ~58.0.25`) |
| Language | TypeScript (`~6.0.3`, strict mode) |
| Navigation | Expo Router (`~58.0.31`) file-based routing |
| Local Persistence | `@react-native-async-storage/async-storage` (`3.1.1`) |
| Authentication | Firebase Authentication (`firebase 12.15.0`) with AsyncStorage persistence & email verification |
| Database & Security | Cloud Firestore + strict role/church security rules (`firestore.rules`, `firestore.indexes.json`) |
| Image Hosting | Cloudinary CDN (compressed uploads at `quality: 0.7`) |
| Build & Distribution | Expo EAS Build (`eas.json`, `app.json`) |

---

## Core Architecture & Features

- **Parish Directory & Search (`utils/search.ts`, `utils/sort.ts`)**
  - Browse `Ward -> Unit -> Family -> Members` with numeric-aware sorting.
  - Word-boundary prefix search across family names, house names, and members (cross-matching matched families for 2+ character queries).
- **Email Verification & Approval Gate**
  - Newly registered parishioners receive a Firebase verification email (`/verifyemail`), then wait in `/pending` until approved by an admin.
  - Legacy `approved` parishioners and `admin` accounts bypass email verification gating.
  - Existing families can be selected via instant family autocomplete (`familyDirectoryIndex`) during registration, automatically filling Ward and Unit.
  - Declined (`rejected`) applicants can re-submit their request with the same email and password directly from the Registration screen.
- **Parish Information & Quick Actions**
  - Weekly Mass Timings, Upcoming Events, Parish Announcements & Death Notices (`type: 'death'`), and Need Help? direct calling contacts.
- **Parish Administration (`/admin`, `/adminscreens/*`)**
  - Approve/reject pending registrations (with `Email Verified` / `Email Unverified` status indicators and duplicate-member protection), review Ward/Unit transfer requests, manage Wards/Units/Families/Members (including safe cascade family deletion), Church Officials, Help Contacts, Mass Timings, Events, and Announcements.

---

## Data & Photo Capacity Summary

| Resource | Free-Tier / Client Capacity | Practical Guidance |
|---|---|---|
| **Firestore Storage** | `1 GiB` free tier | ~500,000+ text records (wards, units, families, members, notices). |
| **Directory Search Smoothness** | `5,000–10,000` families | Client-side search and sorting (`utils/search.ts`, `utils/sort.ts`) stay responsive for a full parish directory without extra search infrastructure. |
| **Cloudinary Media CDN** | `25` monthly credits | ~4,000+ compressed square portraits uploaded at `quality: 0.7` (storage + bandwidth). |
| **Firestore Daily Quotas** | `50,000` reads / `20,000` writes per day | Easily supports typical daily parish usage on the Spark free tier. |
| **Firebase Auth Rate Limit** | ~`100` signups/hour per IP | On launch day at church, encourage parishioners to sign up over cellular mobile data rather than sharing one church Wi-Fi IP. |

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start the Expo development server:**
   ```bash
   npx expo start
   ```

---

## Verification & Testing

Run TypeScript type checking and the unit test suite (security rules/routing evaluator, sorting engine, and search ranking engine):

```bash
npx tsc --noEmit
npm test
```

---

## Deploying Firestore Rules & Indexes

Deploy security rules and composite indexes after any update to `firestore.rules` or `firestore.indexes.json`:

```bash
npx firebase-tools deploy --only firestore:rules
npx firebase-tools deploy --only firestore:indexes
```

---

## EAS Standalone Builds

Builds are configured in `eas.json` (`development`, `preview`, and `production` profiles) for bundle/package ID `com.marthmariamchurch.directory`:

```bash
# Android internal APK preview build
npx eas-cli build -p android --profile preview

# Production Android / iOS store builds
npx eas-cli build -p android --profile production
npx eas-cli build -p ios --profile production
```
