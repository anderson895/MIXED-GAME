import {
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { auth, googleProvider, facebookProvider } from '../config/firebase';
import { api } from '../utils/api';

/**
 * Sign in with Google
 * @returns {Promise<Object>} User data with token
 */
export const signInWithGoogle = async () => {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const user = result.user;
    
    // Get the ID token
    const token = await user.getIdToken();
    
    // Send to backend for verification and user creation/login
    const response = await api.post('/auth/google', {
      idToken: token,
      email: user.email,
      displayName: user.displayName,
      photoURL: user.photoURL,
    });
    
    return response.data;
  } catch (error) {
    console.error('Google sign-in error:', error);
    throw error;
  }
};

/**
 * Sign in with Facebook
 * @returns {Promise<Object>} User data with token
 */
export const signInWithFacebook = async () => {
  try {
    const result = await signInWithPopup(auth, facebookProvider);
    const user = result.user;
    
    // Get the ID token
    const token = await user.getIdToken();
    
    // Extract full name from displayName
    const nameParts = user.displayName?.split(' ') || [];
    const firstName = nameParts[0] || '';
    const lastName = nameParts.slice(1).join(' ') || '';
    
    // Send to backend for verification and user creation/login
    const response = await api.post('/auth/facebook', {
      idToken: token,
      email: user.email,
      displayName: user.displayName,
      firstName,
      lastName,
      photoURL: user.photoURL,
    });
    
    return response.data;
  } catch (error) {
    console.error('Facebook sign-in error:', error);
    throw error;
  }
};

/**
 * Register with email and password
 */
export const registerWithEmail = async (email, password) => {
  try {
    const result = await createUserWithEmailAndPassword(auth, email, password);
    const user = result.user;
    const token = await user.getIdToken();
    
    return {
      user: {
        uid: user.uid,
        email: user.email,
      },
      token,
    };
  } catch (error) {
    console.error('Email registration error:', error);
    throw error;
  }
};

/**
 * Sign in with email and password
 */
export const signInWithEmail = async (email, password) => {
  try {
    const result = await signInWithEmailAndPassword(auth, email, password);
    const user = result.user;
    const token = await user.getIdToken();
    
    return {
      user: {
        uid: user.uid,
        email: user.email,
      },
      token,
    };
  } catch (error) {
    console.error('Email sign-in error:', error);
    throw error;
  }
};

/**
 * Sign out
 */
export const signOut = async () => {
  try {
    await firebaseSignOut(auth);
    // Backend logout is handled in AuthContext
  } catch (error) {
    console.error('Sign out error:', error);
    throw error;
  }
};
