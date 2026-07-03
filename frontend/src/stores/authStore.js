/**
 * XIOPATH — Auth Store (Zustand)
 * ================================
 * Manages authentication state with localStorage persistence.
 */
import { create } from 'zustand';
import api from '../lib/api';

const useAuthStore = create((set, get) => ({
  // ─── State ─────────────────────────────────────────────────
  user: null,
  token: null,
  isAuthenticated: false,
  isLoading: true, // Loading until hydration completes

  // ─── Actions ───────────────────────────────────────────────

  /** Hydrate from localStorage on app boot */
  hydrate: () => {
    const token = localStorage.getItem('xp_token');
    const userJson = localStorage.getItem('xp_user');

    if (token && userJson) {
      try {
        const user = JSON.parse(userJson);
        set({ user, token, isAuthenticated: true, isLoading: false });
      } catch {
        // Corrupted storage — clean up
        localStorage.removeItem('xp_token');
        localStorage.removeItem('xp_user');
        set({ isLoading: false });
      }
    } else {
      set({ isLoading: false });
    }
  },

  /** Login with username/password */
  login: async (username, password) => {
    const res = await api.post('/auth/login', { username, password });
    const { token, role, username: uname } = res.data;

    const user = { username: uname, role, id: res.data.sub };

    localStorage.setItem('xp_token', token);
    localStorage.setItem('xp_user', JSON.stringify(user));

    set({ user, token, isAuthenticated: true });
    return user;
  },

  /** Signup with username/password/role */
  signup: async (username, password, role = 'client') => {
    await api.post('/auth/signup', { username, password, role });
  },

  /** Logout and clear state */
  logout: () => {
    localStorage.removeItem('xp_token');
    localStorage.removeItem('xp_user');
    set({ user: null, token: null, isAuthenticated: false });
  },

  /** Check if user has a specific role */
  hasRole: (role) => {
    const { user } = get();
    return user?.role === role;
  },

  /** Get the user's display initials */
  getInitials: () => {
    const { user } = get();
    if (!user?.username) return '?';
    return user.username.slice(0, 2).toUpperCase();
  },
}));

export default useAuthStore;
