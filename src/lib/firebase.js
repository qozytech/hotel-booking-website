import { initializeApp, getApps } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Firebase web configuration for the Haven House Hotel project.
// These web-app identifiers are intended for client-side use; protect data
// with Firebase Security Rules and restrict the API key in Google Cloud.
const firebaseConfig = {
  apiKey: "AIzaSyDRbzvTChz8DnH6rk42PsmDbZzTaaU21EY",
  authDomain: "haven-house-hotel.firebaseapp.com",
  projectId: "haven-house-hotel",
  storageBucket: "haven-house-hotel.firebasestorage.app",
  messagingSenderId: "649783670134",
  appId: "1:649783670134:web:b5bbf36ebf652e528a3657",
  measurementId: "G-LK3LQCV5F5",
};

export const firebaseConfigured = true;
const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
