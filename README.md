# TaskFlow — Personal Task Manager

A feature-rich personal task management app built with React Native + Expo. TaskFlow combines smart filtering, end-to-end encryption, custom categories, drag-to-reorder, and real-time sync into a clean, polished mobile experience.

---

## Screenshots

> Add screenshots here after building the app.

---

## Features

### Task Management
- Create, edit, and delete tasks with title, description, due date, priority, and category
- Mark tasks complete / incomplete
- Pin important tasks to keep them at the top
- Drag-and-drop to manually reorder tasks in any filter view
- Progress bar showing completion ratio at a glance
- Pull-to-refresh

### Smart Filters
Six built-in filter tabs always visible on the home screen:

| Tab | Shows |
|-----|-------|
| All | Every task |
| Pinned | Pinned tasks only |
| Today | Tasks due today (incomplete) |
| Upcoming | Tasks due tomorrow or later |
| Active | All incomplete tasks |
| Completed | Finished tasks |

### Custom Categories
- Create unlimited custom categories (e.g. Work, Personal, Shopping)
- Categories appear as draggable pills alongside smart filter tabs
- Long-press any tab → drag left/right to reorder
- Auto-scroll when dragging near screen edges
- Delete a category without deleting its tasks
- Tab order persisted across app restarts

### End-to-End Encryption
- Task titles and descriptions are encrypted on-device before being stored in Firestore
- Algorithm: **XSalsa20-Poly1305** (NaCl secretbox) — authenticated encryption
- 256-bit key stored in device secure storage (Android Keystore / iOS Keychain)
- Key fingerprint shown in Security screen (8-char SHA-256 hash)
- Export your key as a `.key` file to back it up or share across devices
- Import a key from another device to read shared tasks
- Regenerate key at any time (warning: old tasks become unreadable)

### Notifications
- Schedule reminders at the exact due time
- Add early reminders: 30 min, 1 hour, or 2 hours before
- Notifications auto-cancel when a task is marked complete or deleted
- Android custom notification channel with vibration pattern

### Authentication
- **Email / Password** — Register and log in
- **Google Sign-In** — One-tap authentication
- **Guest Mode** — Use the app fully without an account (local only, no cloud sync)

### Dark Mode
- Full dark/light theme toggle
- Preference saved locally, persists across restarts

### OTA Updates
- App checks for over-the-air updates on launch (production only)
- Alerts user when a new version is ready with "Restart Now / Later" options

---

## Tech Stack

| Category | Technology | Version |
|---|---|---|
| Framework | React Native | 0.81.5 |
| Build Tool | Expo SDK | ~54.0.0 |
| Backend / DB | Firebase Firestore | ^12.11.0 |
| Auth | Firebase Auth + Google Sign-In | ^16.1.2 |
| Encryption | TweetNaCl.js (NaCl secretbox) | ^1.0.3 |
| Secure Storage | Expo SecureStore | ~15.0.8 |
| Local Storage | AsyncStorage | ^2.2.0 |
| Navigation | React Navigation (Stack) | ^7.14.6 |
| Animations | React Native Reanimated | ^4.2.3 |
| Gestures | React Native Gesture Handler | ~2.28.0 |
| Drag & Drop (tasks) | react-native-draggable-flatlist | ^4.0.3 |
| Notifications | Expo Notifications | ~0.32.16 |
| Icons | Expo Vector Icons (Ionicons) | ^15.1.1 |
| Date Picker | react-native-modal-datetime-picker | ^18.0.0 |
| Clipboard | React Native Clipboard | ^1.16.3 |
| File Export | Expo FileSystem + Expo Sharing | ~19.0.21 |

---

## Project Structure

```
taskflow/
├── App.js                          # Root component, providers, OTA update modal
├── index.js                        # Entry point
├── app.json                        # Expo config (version, plugins, OTA URL)
├── eas.json                        # EAS Build profiles (development, preview, production)
├── babel.config.js                 # Babel config with reanimated plugin
├── .env                            # Firebase keys (git-ignored, never committed)
│
└── src/
    ├── config/
    │   └── firebase.js             # Firebase app initialization
    │
    ├── context/
    │   ├── AuthContext.js          # Auth state (email, Google, guest)
    │   ├── ThemeContext.js         # Dark/light theme
    │   └── EncryptionContext.js    # Encryption key session management
    │
    ├── hooks/
    │   ├── useAppUpdates.js        # OTA update checker
    │   ├── useTaskService.js       # Task CRUD hook
    │   └── useAppUpdates.js        # Background update checker
    │
    ├── navigation/
    │   ├── RootNavigator.js        # Auth-gated root router
    │   └── AppNavigator.js         # App screens stack
    │
    ├── screens/
    │   ├── auth/                   # Login / Register screens
    │   └── app/
    │       ├── HomeScreen.js       # Main task list + filter tabs
    │       ├── AddTaskScreen.js    # Create new task
    │       ├── TaskDetailScreen.js # View / edit task
    │       └── SecurityScreen.js   # Encryption key management
    │
    ├── services/
    │   ├── taskService.js          # Firestore CRUD + encryption
    │   ├── categoryService.js      # Local category management
    │   ├── notificationService.js  # Expo notifications scheduling
    │   ├── encryptionService.js    # NaCl encrypt/decrypt + key I/O
    │   └── localTaskService.js     # Guest mode local task storage
    │
    └── utils/
        └── constants.js            # Colors, fonts, spacing, version
```

---

## Getting Started

### Prerequisites
- Node.js 18+
- Expo CLI: `npm install -g expo-cli`
- EAS CLI: `npm install -g eas-cli`
- Android device or emulator

### 1. Clone the repo
```bash
git clone https://github.com/YOUR_USERNAME/taskflow-todo.git
cd taskflow-todo
```

### 2. Install dependencies
```bash
npm install
```

### 3. Set up environment variables
Create a `.env` file in the root directory:
```
EXPO_PUBLIC_FIREBASE_API_KEY=your_api_key
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
EXPO_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project.firebasestorage.app
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
EXPO_PUBLIC_FIREBASE_APP_ID=your_app_id
```

You can get these values from your [Firebase Console](https://console.firebase.google.com) → Project Settings → Your Apps.

### 4. Set up Firebase
- Enable **Email/Password** and **Google** sign-in methods in Firebase Auth
- Create a **Firestore** database
- Apply these security rules in Firestore → Rules:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /tasks/{taskId} {
      allow read, write: if request.auth != null
        && request.auth.uid == resource.data.userId;
      allow create: if request.auth != null
        && request.auth.uid == request.resource.data.userId;
    }
  }
}
```

### 5. Start the dev server
```bash
npx expo start
```

---

## Building & Deploying

### Development build (with dev client)
```bash
eas build --platform android --profile development
```

### Preview APK (share with testers)
```bash
eas build --platform android --profile preview
```

### Push an OTA update (no rebuild needed)
After any JS-only change (UI, logic, styles):
```bash
eas update --channel preview --message "describe what changed"
```
Users get the update automatically on next app open.

### Production release
```bash
eas build --platform android --profile production
```

---

## App Versioning

Version is controlled in `app.json`:
```json
"version": "10.0.0"
```

The first number maps to the in-app display: `"10.0.0"` → **R.V.10**

To bump the version: change the first number in `app.json` (e.g. `"11.0.0"` → R.V.11).

---

## Environment Variables Reference

| Variable | Description |
|---|---|
| `EXPO_PUBLIC_FIREBASE_API_KEY` | Firebase web API key |
| `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN` | Firebase auth domain |
| `EXPO_PUBLIC_FIREBASE_PROJECT_ID` | Firestore project ID |
| `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET` | Firebase storage bucket |
| `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | FCM sender ID |
| `EXPO_PUBLIC_FIREBASE_APP_ID` | Firebase app ID |

> **Note:** All variables must be prefixed with `EXPO_PUBLIC_` to be accessible in the JS bundle. The `.env` file is git-ignored and should never be committed.

---

## Security Notes

- Firebase API keys in React Native are **not secret** — they are always extractable from any APK. Security is enforced via Firestore Security Rules (see above).
- Task content is encrypted client-side before leaving the device. Firebase only stores ciphertext.
- The encryption key never leaves the device unless the user explicitly exports it.
- Guest mode data is stored only on-device — nothing is sent to Firebase.

---

## License

MIT
