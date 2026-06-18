import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import firebaseConfig from "../../firebase-applet-config.json";

// Handle hot-reloading / multiple environments safely
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export { app };
export const db = getFirestore(app);
export const auth = getAuth(app);
