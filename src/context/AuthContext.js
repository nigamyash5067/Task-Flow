import React, { createContext, useContext, useState, useEffect } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../config/firebase';
import { signUp, signIn, signInWithGoogle, logOut } from '../services/authService';
import { GoogleSignin } from '@react-native-google-signin/google-signin';

const AuthContext = createContext({});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const register = async (email, password, displayName) => {
    return await signUp(email, password, displayName);
  };

  const login = async (email, password) => {
    return await signIn(email, password);
  };

  const loginWithGoogle = async (idToken) => {
    return await signInWithGoogle(idToken);
  };

  const continueAsGuest = () => {
    setUser({ uid: 'guest_local', isGuest: true, displayName: 'Guest', email: null });
  };

  const logout = async () => {
    if (user?.isGuest) {
      setUser(null);
      return;
    }
    await logOut();
    try { await GoogleSignin.signOut(); } catch {}
  };

  return (
    <AuthContext.Provider value={{ user, loading, register, login, loginWithGoogle, logout, continueAsGuest }}>
      {children}
    </AuthContext.Provider>
  );
};
