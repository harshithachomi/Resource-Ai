import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

const ROLE_MAP = {
  admin: 'admin',
  administrator: 'admin',
  analyst: 'analyst',
  'resource analyst': 'analyst',
  citizen: 'citizen',
  farmer: 'farmer',
};

export function normalizeRole(role) {
  if (!role) return 'citizen';
  return ROLE_MAP[String(role).trim().toLowerCase()] || 'citizen';
}

export function getDashboardPathForRole(role) {
  const norm = normalizeRole(role);
  if (norm === 'farmer') return '/farmer';
  if (norm === 'admin') return '/admin';
  if (norm === 'analyst') return '/analyst';
  return '/citizen';
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const raw = sessionStorage.getItem('resourcetwin_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => sessionStorage.getItem('resourcetwin_token'));
  const [loading, setLoading] = useState(Boolean(token));

  useEffect(() => {
    localStorage.removeItem('resourcetwin_preview');
    localStorage.removeItem('resourcetwin_token');
    localStorage.removeItem('resourcetwin_user');
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get('/auth/me')
      .then((res) => {
        setUser(res.data.user);
        sessionStorage.setItem('resourcetwin_user', JSON.stringify(res.data.user));
      })
      .catch(() => {
        sessionStorage.removeItem('resourcetwin_token');
        sessionStorage.removeItem('resourcetwin_user');
        setToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, [token]);

  const login = async (email, password, role) => {
    const payload = { email, password };
    if (role) payload.role = role;
    const res = await api.post('/auth/login', payload);
    const { access_token, user: loggedUser } = res.data;
    localStorage.removeItem('resourcetwin_preview');
    sessionStorage.setItem('resourcetwin_token', access_token);
    sessionStorage.setItem('resourcetwin_user', JSON.stringify(loggedUser));
    setToken(access_token);
    setUser(loggedUser);
    return loggedUser;
  };

  const register = async (formData) => {
    const res = await api.post('/auth/register', formData);
    const { access_token, user: createdUser } = res.data;
    localStorage.removeItem('resourcetwin_preview');
    sessionStorage.setItem('resourcetwin_token', access_token);
    sessionStorage.setItem('resourcetwin_user', JSON.stringify(createdUser));
    setToken(access_token);
    setUser(createdUser);
    return createdUser;
  };

  const logout = async () => {
    try {
      if (token) {
        await api.post('/auth/logout');
      }
    } catch {
      // Proceed with local sign-out even if server is offline
    } finally {
      sessionStorage.removeItem('resourcetwin_token');
      sessionStorage.removeItem('resourcetwin_user');
      localStorage.removeItem('resourcetwin_token');
      localStorage.removeItem('resourcetwin_user');
      localStorage.removeItem('resourcetwin_preview');
      setToken(null);
      setUser(null);
    }
  };

  const permissions = useMemo(() => {
    const role = normalizeRole(user?.role);
    return {
      role,
      isAdmin: role === 'admin',
      canPredict: ['admin', 'analyst'].includes(role),
      canUploadDatasets: ['admin', 'analyst'].includes(role),
      canApproveAllocations: ['admin'].includes(role),
      canGenerateAllocation: ['admin', 'analyst'].includes(role),
      canSimulate: ['admin', 'analyst'].includes(role),
      canManageAlerts: ['admin', 'analyst'].includes(role),
      canManageReports: ['admin', 'analyst'].includes(role),
      canViewAnalytics: ['admin', 'analyst'].includes(role),
      isReadOnly: role === 'citizen',
    };
  }, [user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        previewMode: false,
        isAuthenticated: Boolean(token && user),
        login,
        register,
        logout,
        permissions,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
