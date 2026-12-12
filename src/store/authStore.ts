import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { setAccessToken, setRefreshHandlers, setUnauthorizedHandler } from '@/api/axiosClient';
import type { AdminUser, AuthSession } from '@/types/auth';
import { sessionStateStorage } from './sessionStorage';

interface AuthState {
  admin: AdminUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  hasHydrated: boolean;
  setSession: (session: AuthSession) => void;
  /** Replaces the stored administrator after a profile change, without touching the session. */
  setAdmin: (admin: AdminUser) => void;
  logout: () => void;
}

/**
 * Holds the admin's session client-side only — the access token is opaque here, never inspected or trusted for
 * authorization. `axiosClient` is told about token changes through `setAccessToken`/`setUnauthorizedHandler`
 * rather than importing this store, so the two modules don't form a cycle.
 */
export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      admin: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      hasHydrated: false,
      setSession: (session) => {
        setAccessToken(session.accessToken);
        set({
          admin: session.admin,
          accessToken: session.accessToken,
          refreshToken: session.refreshToken,
          isAuthenticated: true,
        });
      },
      setAdmin: (admin) => set({ admin }),
      logout: () => {
        setAccessToken(null);
        set({ admin: null, accessToken: null, refreshToken: null, isAuthenticated: false });
      },
    }),
    {
      name: 'ormitech-admin-auth',
      storage: createJSONStorage(() => sessionStateStorage),
      partialize: (state) => ({
        admin: state.admin,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        isAuthenticated: state.isAuthenticated,
      }),
      onRehydrateStorage: () => (state) => {
        if (state?.accessToken) setAccessToken(state.accessToken);
      },
    },
  ),
);

// hasHydrated must be set AFTER create() returns so useAuthStore is defined.
useAuthStore.persist.onFinishHydration(() => {
  useAuthStore.setState({ hasHydrated: true });
});
if (useAuthStore.persist.hasHydrated()) {
  useAuthStore.setState({ hasHydrated: true });
}

setUnauthorizedHandler(() => useAuthStore.getState().logout());

setRefreshHandlers({
  getRefreshToken: () => useAuthStore.getState().refreshToken,
  getAccessToken: () => useAuthStore.getState().accessToken,
  // The stored session is the truth shared by every tab; read it before spending a refresh token. (Storage reads are synchronous.)
  syncSession: () => {
    void useAuthStore.persist.rehydrate();
  },
  onRefreshed: ({ accessToken, refreshToken }) => {
    setAccessToken(accessToken);
    useAuthStore.setState({ accessToken, refreshToken });
  },
});
