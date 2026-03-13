# Hifdh Daily Planner

A beautiful Quran memorisation tracker with calendar view, daily journal, and cross-device sync via Firebase.

---

## Setup Guide (15–20 minutes, one-time)

### Step 1: Install Node.js

If you don't have Node.js installed:
- Go to https://nodejs.org
- Download the **LTS** version
- Install it (just click through the installer)

To check it's installed, open Terminal (Mac) or Command Prompt (Windows) and type:
```
node --version
```

### Step 2: Set up Firebase (free)

1. Go to https://console.firebase.google.com
2. Click **"Create a project"** (or "Add project")
3. Name it something like `hifdh-planner`
4. Disable Google Analytics (not needed) → Click **Create Project**
5. Once created, click the **web icon** `</>` on the project homepage to add a web app
6. Name it `hifdh-planner` → Click **Register app**
7. You'll see a config block like this — **copy it**:
   ```js
   const firebaseConfig = {
     apiKey: "AIza...",
     authDomain: "hifdh-planner-xxxxx.firebaseapp.com",
     projectId: "hifdh-planner-xxxxx",
     storageBucket: "hifdh-planner-xxxxx.appspot.com",
     messagingSenderId: "123456789",
     appId: "1:123456789:web:abc123"
   };
   ```
8. Click **Continue to console**

### Step 3: Enable Google Sign-In

1. In your Firebase project, go to **Build → Authentication** (left sidebar)
2. Click **Get started**
3. Under "Sign-in providers", click **Google**
4. Toggle **Enable** on
5. Select your email as the project support email
6. Click **Save**

### Step 4: Set up Firestore Database

1. Go to **Build → Firestore Database** (left sidebar)
2. Click **Create database**
3. Choose **Start in test mode** (we'll secure it after)
4. Pick the closest region → Click **Enable**

After it's created, go to the **Rules** tab and replace the rules with:
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /planners/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```
Click **Publish**. This ensures only you can read/write your own data.

### Step 5: Add your Firebase config to the app

Open the file `src/firebase.js` in any text editor and replace the placeholder values with your actual Firebase config from Step 2:

```js
const firebaseConfig = {
  apiKey: "YOUR_ACTUAL_API_KEY",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project-id",
  storageBucket: "your-project.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abc123",
};
```

### Step 6: Install and run locally

Open Terminal/Command Prompt, navigate to this folder, and run:

```bash
cd hifdh-planner
npm install
npm run dev
```

You'll see a URL like `http://localhost:5173` — open it in your browser. You should see the login screen.

---

## Deploying to Vercel (free — makes it accessible from any device)

### Step 1: Push to GitHub

1. Create a free account at https://github.com if you don't have one
2. Create a new repository called `hifdh-planner`
3. In your terminal, from inside the project folder:
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/hifdh-planner.git
   git push -u origin main
   ```

### Step 2: Deploy on Vercel

1. Go to https://vercel.com and sign up with your GitHub account
2. Click **"Add New Project"**
3. Import your `hifdh-planner` repository
4. Leave all settings as default (Vite is auto-detected)
5. Click **Deploy**
6. In 1–2 minutes you'll get a URL like `hifdh-planner.vercel.app`

### Step 3: Add your Vercel URL to Firebase

1. Go back to Firebase Console → **Authentication → Settings → Authorized domains**
2. Click **Add domain**
3. Add your Vercel URL (e.g., `hifdh-planner.vercel.app`)
4. This allows Google Sign-In to work on your deployed site

---

## Using the App

1. Open your Vercel URL on any device (phone, tablet, laptop)
2. Sign in with Google
3. Click any day on the calendar to open the journal
4. Fill in your memorisation, revision, reflections
5. Everything auto-saves and syncs instantly across devices

---

## Folder Structure

```
hifdh-planner/
├── index.html          # Main HTML file
├── package.json        # Dependencies
├── vite.config.js      # Build config
└── src/
    ├── main.jsx        # Entry point
    ├── firebase.js     # Firebase config (edit this!)
    └── App.jsx         # All components and logic
```
