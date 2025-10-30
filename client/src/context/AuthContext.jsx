/* eslint-disable react-refresh/only-export-components */
import { useState, useEffect, createContext, useContext } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Cookies from 'js-cookie';
import toast from 'react-hot-toast';
import { signInWithGoogle } from '../services/authService';
import { api, API_BASE_URL } from '../utils/api';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    // Initialize user from cookies on app start
    const userCookie = Cookies.get('user');
    return userCookie ? JSON.parse(userCookie) : null;
  });
  const [loading, setLoading] = useState(true);
  const queryClient = useQueryClient();

  // Check if user is authenticated
  const { data: userData, isLoading } = useQuery({
    queryKey: ['user'],
    queryFn: async () => {
      const token = Cookies.get('authToken');
      if (!token) return null;

      const response = await api.get('/auth/me');
      return response.data.user;
    },
    retry: false,
    enabled: !!Cookies.get('authToken'),
    onError: (error) => {
      // Only clear tokens if it's a real auth error, not a network error
      if (error.response?.status === 401) {
        Cookies.remove('authToken');
        Cookies.remove('refreshToken');
        Cookies.remove('user');
        setUser(null);
      }
    },
  });

  useEffect(() => {
    if (!isLoading) {
      if (userData) {
        setUser(userData);
        // Update user cookie with fresh data
        Cookies.set('user', JSON.stringify(userData), {
          secure: import.meta.env.MODE === 'production',
          sameSite: 'strict',
          expires: 7
        });
      } else if (!Cookies.get('authToken')) {
        // Only clear user if there's no auth token
        setUser(null);
      }
      setLoading(false);
    }
  }, [userData, isLoading]);

  // Login mutation
  const loginMutation = useMutation({
    mutationFn: async ({ email, password }) => {
      const response = await api.post('/auth/login', { email, password });
      return response.data;
    },
    onSuccess: (data) => {
      const { user, tokens } = data;
      
      // Store tokens in cookies
      Cookies.set('authToken', tokens.accessToken, {
        secure: import.meta.env.MODE === 'production',
        sameSite: 'strict',
        expires: 1/24/4 // 15 minutes
      });
      
      Cookies.set('refreshToken', tokens.refreshToken, {
        secure: import.meta.env.MODE === 'production',
        sameSite: 'strict',
        expires: 7 // 7 days
      });
      
      // Also store user data in cookies for quick access
      Cookies.set('user', JSON.stringify(user), {
        secure: import.meta.env.MODE === 'production',
        sameSite: 'strict',
        expires: 7 // 7 days
      });
      
      setUser(user);
      queryClient.invalidateQueries({ queryKey: ['user'] });
      toast.success(`Welcome back, ${user.username}!`);
    },
    onError: (error) => {
      const message = error.response?.data?.message || 'Login failed';
      toast.error(message);
    },
  });

  // Register mutation
  const registerMutation = useMutation({
    mutationFn: async ({ email, username, password, firstName, lastName }) => {
      const response = await api.post('/auth/register', {
        email,
        username,
        password,
        firstName,
        lastName,
      });
      return response.data;
    },
    onSuccess: (data) => {
      const { user, tokens } = data;
      
      // Store tokens in cookies (consistent with login)
      Cookies.set('authToken', tokens.accessToken, {
        secure: import.meta.env.MODE === 'production',
        sameSite: 'strict',
        expires: 1/24/4 // 15 minutes
      });
      
      Cookies.set('refreshToken', tokens.refreshToken, {
        secure: import.meta.env.MODE === 'production',
        sameSite: 'strict',
        expires: 7 // 7 days
      });
      
      // Also store user data in cookies for quick access
      Cookies.set('user', JSON.stringify(user), {
        secure: import.meta.env.MODE === 'production',
        sameSite: 'strict',
        expires: 7 // 7 days
      });
      
      setUser(user);
      queryClient.invalidateQueries({ queryKey: ['user'] });
      toast.success(`Welcome to Sari-Saring Laro, ${user.username}!`);
    },
    onError: (error) => {
      const message = error.response?.data?.message || 'Registration failed';
      toast.error(message);
    },
  });

  // Logout mutation
  const logoutMutation = useMutation({
    mutationFn: async () => {
      const refreshToken = Cookies.get('refreshToken');
      if (refreshToken) {
        await api.post('/auth/logout', { refreshToken });
      }
    },
    onSuccess: () => {
      // Clear cookies
      Cookies.remove('authToken');
      Cookies.remove('refreshToken');
      Cookies.remove('user');
      
      setUser(null);
      queryClient.clear();
      toast.success('Logged out successfully');
    },
    onError: () => {
      // Even if logout fails on server, clear cookies
      Cookies.remove('authToken');
      Cookies.remove('refreshToken');
      Cookies.remove('user');
      setUser(null);
      queryClient.clear();
      toast.success('Logged out successfully');
    },
  });

  // Update profile mutation
  const updateProfileMutation = useMutation({
    mutationFn: async (profileData) => {
      const response = await api.put('/users/profile', profileData);
      return response.data;
    },
    onSuccess: (data) => {
      setUser(data.user);
      queryClient.invalidateQueries({ queryKey: ['user'] });
      toast.success('Profile updated successfully');
    },
    onError: (error) => {
      const message = error.response?.data?.message || 'Profile update failed';
      toast.error(message);
    },
  });

  const login = (credentials) => {
    return loginMutation.mutateAsync(credentials);
  };

  const register = (userData) => {
    return registerMutation.mutateAsync(userData);
  };

  const logout = () => {
    return logoutMutation.mutateAsync();
  };

  const updateProfile = (profileData) => {
    return updateProfileMutation.mutateAsync(profileData);
  };

  // Google login
  const loginWithGoogle = async () => {
    try {
      const data = await signInWithGoogle();
      
      const { user: userData, tokens } = data;
      
      Cookies.set('authToken', tokens.accessToken, {
        secure: import.meta.env.MODE === 'production',
        sameSite: 'strict',
        expires: 1/24
      });
      
      Cookies.set('refreshToken', tokens.refreshToken, {
        secure: import.meta.env.MODE === 'production',
        sameSite: 'strict',
        expires: 7
      });
      
      Cookies.set('user', JSON.stringify(userData), {
        secure: import.meta.env.MODE === 'production',
        sameSite: 'strict',
        expires: 7
      });
      
      setUser(userData);
      queryClient.invalidateQueries({ queryKey: ['user'] });
      toast.success(`Welcome back, ${userData.username}!`);
      return userData;
    } catch (error) {
      const message = error.response?.data?.message || 'Google login failed';
      toast.error(message);
      throw error;
    }
  };

  const value = {
    user,
    loading,
    login,
    register,
    logout,
    updateProfile,
    loginWithGoogle,
    isAuthenticated: !!user,
    isLoading: loginMutation.isLoading || registerMutation.isLoading,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// Re-export api for backwards compatibility
export { api } from '../utils/api';
