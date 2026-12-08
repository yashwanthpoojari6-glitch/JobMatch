/* oxlint-disable react/only-export-components */
import { createContext, useContext, useState, useEffect } from 'react';
import API, { setAuthToken } from '../api/axios';

const AuthContext = createContext(null);

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [loading, setLoading] = useState(true);

  // On mount (or when token changes), verify the stored JWT via GET /auth/me
  useEffect(() => {
    const verifyToken = async () => {
      const storedToken = localStorage.getItem('token');
      if (!storedToken || storedToken === 'undefined' || storedToken === 'null') {
        localStorage.removeItem('token');
        setAuthToken(null);
        setUser(null);
        setToken(null);
        setLoading(false);
        return;
      }

      setAuthToken(storedToken);
      try {
        const res = await API.get('/auth/me');
        setUser(res.data.data);
        setToken(storedToken);
      } catch {
        // Token invalid or expired — clear everything
        localStorage.removeItem('token');
        setAuthToken(null);
        setUser(null);
        setToken(null);
      } finally {
        setLoading(false);
      }
    };

    verifyToken();
  }, []);

  const login = (userData, jwt) => {
    if (jwt && typeof jwt === 'string' && jwt !== 'undefined' && jwt !== 'null') {
      localStorage.setItem('token', jwt);
      setAuthToken(jwt);
      setToken(jwt);
    }
    setUser(userData);
  };

  const updateUser = (userData) => {
    setUser((prev) => (typeof userData === 'function' ? userData(prev) : { ...prev, ...userData }));
  };

  const logout = () => {
    localStorage.removeItem('token');
    setAuthToken(null);
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export default AuthContext;

