import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../lib/api';
import type { AppNotification, HealthResponse, User } from '../lib/types';

interface AuthContextValue {
  user: User | null;
  notifications: AppNotification[];
  health: HealthResponse | null;
  loading: boolean;
  refreshHealth: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  loginUser: (email: string, password: string) => Promise<User>;
  registerUser: (payload: {
    name: string;
    email: string;
    phone?: string;
    password: string;
  }) => Promise<User>;
  loginAdmin: (email: string, password: string) => Promise<User>;
  logout: () => void;
  markAllNotificationsRead: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshHealth = useCallback(async () => {
    try {
      const h = await apiRequest<HealthResponse>('/health');
      setHealth(h);
    } catch {
      // Ignore transient network failures during boot
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setNotifications([]);
      return;
    }
    try {
      const data = await apiRequest<{ user: User; notifications: AppNotification[] }>('/auth/me');
      setUser(data.user);
      setNotifications(data.notifications || []);
    } catch {
      setStoredToken(null);
      setUser(null);
      setNotifications([]);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      await refreshHealth();
      await refreshProfile();
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [refreshHealth, refreshProfile]);

  const loginUser = async (email: string, password: string) => {
    const data = await apiRequest<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(data.token);
    setUser(data.user);
    await refreshProfile();
    return data.user;
  };

  const registerUser = async (payload: {
    name: string;
    email: string;
    phone?: string;
    password: string;
  }) => {
    const data = await apiRequest<{ token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setStoredToken(data.token);
    setUser(data.user);
    await refreshProfile();
    return data.user;
  };

  const loginAdmin = async (email: string, password: string) => {
    const data = await apiRequest<{ token: string; user: User }>('/auth/admin/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(data.token);
    setUser(data.user);
    await refreshProfile();
    return data.user;
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
    setNotifications([]);
  };

  const markAllNotificationsRead = async () => {
    await apiRequest('/auth/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        notifications,
        health,
        loading,
        refreshHealth,
        refreshProfile,
        loginUser,
        registerUser,
        loginAdmin,
        logout,
        markAllNotificationsRead,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
