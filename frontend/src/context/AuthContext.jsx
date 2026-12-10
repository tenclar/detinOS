import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  apiRequest,
  clearAuthSession,
  getStoredToken,
  getStoredUser,
  saveAuthSession,
  updateStoredUser,
} from '../services/api';
import { formatRoleLabel, getInitials } from '../utils/auth';

const AuthContext = createContext(null);

const enrichUser = (rawUser) => {
  if (!rawUser) return null;
  return {
    ...rawUser,
    roleLabel: formatRoleLabel(rawUser.role),
    initials: getInitials(rawUser.name),
  };
};

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(() => {
    const storedToken = getStoredToken();
    const storedUser = getStoredUser();
    return storedToken && storedUser ? enrichUser(storedUser) : null;
  });
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()));

  const logout = useCallback(() => {
    clearAuthSession();
    setToken(null);
    setUser(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const activeToken = getStoredToken();
    if (!activeToken) {
      logout();
      return null;
    }

    try {
      const profile = await apiRequest('/auth/me');
      const formatted = enrichUser(profile);
      setUser(formatted);
      updateStoredUser(formatted);
      return formatted;
    } catch {
      logout();
      return null;
    }
  }, [logout]);

  useEffect(() => {
    let active = true;

    async function verifySession() {
      if (!getStoredToken()) {
        if (active) setLoading(false);
        return;
      }

      await refreshProfile();
      if (active) setLoading(false);
    }

    verifySession();

    const handleUnauthorized = () => {
      logout();
    };

    window.addEventListener('detinos:unauthorized', handleUnauthorized);
    return () => {
      active = false;
      window.removeEventListener('detinos:unauthorized', handleUnauthorized);
    };
  }, [logout, refreshProfile]);

  const login = async (loginInput, passwordInput, remember = true) => {
    const data = await apiRequest('/auth/login', {
      method: 'POST',
      body: {
        login: loginInput.trim(),
        password: passwordInput,
      },
      skipAuth: true,
    });

    if (!data?.token || !data?.user) {
      throw new Error('Resposta de autenticação inválida do servidor.');
    }

    const formattedUser = enrichUser(data.user);
    saveAuthSession(data.token, formattedUser, remember);
    setToken(data.token);
    setUser(formattedUser);
    return formattedUser;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user && token),
        login,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
