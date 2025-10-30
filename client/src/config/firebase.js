import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, FacebookAuthProvider } from 'firebase/auth';

// Firebase configuration - replace with your actual Firebase config
// Get this from Firebase Console: Project Settings > Your apps > Web app
const firebaseConfig = {
    apiKey: "AIzaSyD6MunGcsjAibB_gtOaQtW-NRCoY1Z8sdk",
    authDomain: "swapcard-ad795.firebaseapp.com",
    databaseURL: "https://swapcard-ad795-default-rtdb.firebaseio.com",
    projectId: "swapcard-ad795",
    storageBucket: "swapcard-ad795.appspot.com",
    messagingSenderId: "791972473816",
    appId: "1:791972473816:web:9b645278c33e30698a20ad",
    measurementId: "G-RBEBSN8Z99"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase Authentication and get a reference to the service
export const auth = getAuth(app);

// Initialize Auth Providers
export const googleProvider = new GoogleAuthProvider();
export const facebookProvider = new FacebookAuthProvider();

// Configure additional settings
googleProvider.setCustomParameters({
  prompt: 'select_account'
});

facebookProvider.setCustomParameters({
  display: 'popup'
});

export default app;
