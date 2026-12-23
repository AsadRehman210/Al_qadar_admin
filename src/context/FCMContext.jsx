import { createContext, useContext, useEffect, useState } from "react";
import { getToken, onMessage } from "firebase/messaging";
import { getAppMessaging } from "../../firebaseConfig";
import { FIREBASE_VAPID_KEY } from "../global/config";
import { toast } from "react-toastify";
import { t as i18nT } from "i18next";

// Create context
const FCMContext = createContext();

// Hook to use FCM token
export function useFCM() {
  return useContext(FCMContext);
}

// Provider component
export function FCMProvider({ children }) {
  const [fcmToken, setFcmToken] = useState(null);

  useEffect(() => {
    const requestFcmToken = async (messaging) => {
      try {
        // Request notification permission
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          throw new Error("Notification permission not granted");
        }

        // Get FCM token using VAPID key from config
        const token = await getToken(messaging, {
          vapidKey: FIREBASE_VAPID_KEY,
        });

        if (token) {
          setFcmToken(token);
        } else {
          console.warn("No FCM token retrieved");
        }
      } catch (err) {
        console.error("FCM token error:", err.message || err);
        setFcmToken(null);
      }
    };

    let unsubscribe;
    let active = true;

    // Set up foreground message handler
    const handleMessage = (payload) => {
      console.log("Received foreground message:", payload);

      // Show toast notification
      toast.info(
        <div>
          <h4>{payload.notification?.title || i18nT("ui_new_notification")}</h4>
          <p>{payload.notification?.body || ""}</p>
        </div>,
        {
          position: "top-right",
          autoClose: 7000,
          hideProgressBar: false,
          closeOnClick: true,
          pauseOnHover: true,
          draggable: true,
        }
      );
    };

    getAppMessaging().then((messaging) => {
      if (!messaging || !active) return;
      requestFcmToken(messaging);
      unsubscribe = onMessage(messaging, handleMessage);
    });

    // Clean up subscription
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  return (
    <FCMContext.Provider value={{ fcmToken }}>{children}</FCMContext.Provider>
  );
}
