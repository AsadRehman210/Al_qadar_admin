// Import Firebase
import { initializeApp } from "firebase/app";
import { getMessaging, isSupported } from "firebase/messaging"; // ✅ Import FCM

const FIREBASE_CONFIG = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};
// Initialize Firebase with config from environment variables
const app = initializeApp(FIREBASE_CONFIG);
// Safari outside an installed web app (and some private windows) has no push
// support; getMessaging() there throws an unhandled error on every page.
const getAppMessaging = async () => ((await isSupported()) ? getMessaging(app) : null);

// Export Firebase instances
export { getAppMessaging }; // ✅ Export messaging
