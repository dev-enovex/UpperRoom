
import { createContext, useContext, useEffect, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('urs_token');

    if (!token) {
      setLoading(false);
      return;
    }

    api.get('/auth/me')
      .then((r) => setUser(r.data.user))
      .catch(() => localStorage.removeItem('urs_token'))
      .finally(() => setLoading(false));
  }, []);

    // Automatically log users out after 10 minutes of inactivity
  useEffect(() => {
    if (!user) return;

    const INACTIVITY_LIMIT = 10 * 60 * 1000;
    let inactivityTimer;

    const logoutAfterInactivity = () => {
      localStorage.removeItem('urs_token');
      setUser(null);
    };

    const resetInactivityTimer = () => {
      clearTimeout(inactivityTimer);

      inactivityTimer = setTimeout(
        logoutAfterInactivity,
        INACTIVITY_LIMIT
      );
    };

    const activityEvents = [
      'mousemove',
      'mousedown',
      'keydown',
      'scroll',
      'touchstart',
      'click'
    ];

    activityEvents.forEach(event => {
      window.addEventListener(event, resetInactivityTimer);
    });

    resetInactivityTimer();

    return () => {
      clearTimeout(inactivityTimer);

      activityEvents.forEach(event => {
        window.removeEventListener(event, resetInactivityTimer);
      });
    };
  }, [user]);

  const login = async (payload) => {
    const { data } = await api.post('/auth/login', payload);
    localStorage.setItem('urs_token', data.token);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    localStorage.setItem('urs_token', data.token);
    setUser(data.user);
    return data.user;
  };

  const updateProfilePhoto = async (file) => {
    const formData = new FormData();
    formData.append('profilePhoto', file);

    const { data } = await api.patch('/auth/profile-photo', formData);

    setUser(data.user);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem('urs_token');
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        updateProfilePhoto,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
