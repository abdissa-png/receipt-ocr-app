'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { UserType, AuthResponse, LoginInput, RegisterInput } from '@/types/graphql';
import { graphqlClient, subscriptionClient } from '@/lib/graphql';
import { LOGIN_MUTATION, REGISTER_MUTATION, ME_QUERY } from '@/lib/queries';

interface AuthContextType {
  user: UserType | null;
  loading: boolean;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserType | null>(null);
  const [loading, setLoading] = useState(true);

  const isAuthenticated = !!user;

  useEffect(() => {
    // Check if user is logged in on app start
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const token = localStorage.getItem('accessToken');
      if (!token) {
        setLoading(false);
        return;
      }

      graphqlClient.setToken(token);
      subscriptionClient.setToken(token);
      
      const data = await graphqlClient.request<{ me: UserType }>(ME_QUERY);
      setUser(data.me);
    } catch (error) {
      console.error('Auth check failed:', error);
      // Clear invalid token
      localStorage.removeItem('accessToken');
      graphqlClient.clearToken();
    } finally {
      setLoading(false);
    }
  };

  const login = async (input: LoginInput) => {
    try {
      const data = await graphqlClient.request<{ login: AuthResponse }>(
        LOGIN_MUTATION,
        { input }
      );

      const { user: userData, tokens } = data.login;
      
      graphqlClient.setToken(tokens.accessToken);
      subscriptionClient.setToken(tokens.accessToken);
      setUser(userData);
    } catch (error) {
      console.error('Login failed:', error);
      throw error;
    }
  };

  const register = async (input: RegisterInput) => {
    try {
      const data = await graphqlClient.request<{ register: AuthResponse }>(
        REGISTER_MUTATION,
        { input }
      );

      const { user: userData, tokens } = data.register;
      
      graphqlClient.setToken(tokens.accessToken);
      subscriptionClient.setToken(tokens.accessToken);
      setUser(userData);
    } catch (error) {
      console.error('Registration failed:', error);
      throw error;
    }
  };

  const logout = () => {
    graphqlClient.clearToken();
    subscriptionClient.dispose();
    setUser(null);
  };

  const value = {
    user,
    loading,
    login,
    register,
    logout,
    isAuthenticated,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
