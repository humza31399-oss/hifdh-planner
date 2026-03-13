import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// ============================================================
// REPLACE these values with your own Firebase project config.
// See README.md for step-by-step instructions.
// ============================================================
const firebaseConfig = {
  apiKey: "AIzaSyDEAjCEma7VtRGoBnoq7TiMP1BKEDmr6yg",
  authDomain: "hifdh-planner.firebaseapp.com",
  projectId: "hifdh-planner",
  storageBucket: "hifdh-planner.firebasestorage.app",
  messagingSenderId: "1097114508473",
  appId: "1:1097114508473:web:1b130574393d28935d4f68",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);
