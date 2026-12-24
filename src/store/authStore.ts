import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { setAccessToken, setRefreshHandlers, setUnauthorizedHandler } from '@/api/axiosClient';
import type { AdminUser, AuthSession } from '@/types/auth';
import { getRememberPreference, sessionStateStorage } from './sessionStorage';

interface AuthState {
  admin: AdminUser | null;
  /** In memory only: any script on the page could read it from browser storage. */
  accessToken: string | null;
  /** Not a secret: says which HttpOnly cookie holds this session's refresh token. */
  sessionId: string | null;
  /** Only for a session from before the cookie, until its first renewal moves it. */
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
      sessionId: null,
      refreshToken: null,
      isAuthenticated: false,
      hasHydrated: false,
      setSession: (session) => {
        setAccessToken(session.accessToken);
        set({
          admin: session.admin,
          accessToken: session.accessToken,
          sessionId: session.sessionId ?? null,
          refreshToken: session.refreshToken ?? null,
          isAuthenticated: true,
        });
      },
      setAdmin: (admin) => set({ admin }),
      logout: () => {
        setAccessToken(null);
        set({ admin: null, accessToken: null, sessionId: null, refreshToken: null, isAuthenticated: false });
      },
    }),
    {
      name: 'ormitech-admin-auth',
      storage: createJSONStorage(() => sessionStateStorage),
      partialize: (state) => ({
        admin: state.admin,
        sessionId: state.sessionId,
        ...(state.refreshToken ? { refreshToken: state.refreshToken } : {}),
        isAuthenticated: state.isAuthenticated,
      }),
      merge: (persisted, current) => {
        if (!persisted) return current;
        const stored = persisted as Partial<AuthState>;
        const sessionId = stored.sessionId ?? null;
        const refreshToken = stored.refreshToken ?? null;
        const isAuthenticated = Boolean(stored.isAuthenticated && (sessionId || refreshToken));
        // Another tab may have signed in as someone else: this tab's access token belongs to the session it was issued for.
        const accessToken = isAuthenticated && sessionId === current.sessionId ? current.accessToken : null;
        return { ...current, admin: isAuthenticated ? (stored.admin ?? null) : null, sessionId, refreshToken, isAuthenticated, accessToken };
      },
      onRehydrateStorage: () => (state) => {
        setAccessToken(state?.accessToken ?? null);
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
  getSessionId: () => useAuthStore.getState().sessionId,
  getRefreshToken: () => useAuthStore.getState().refreshToken,
  isRemembered: getRememberPreference,
  getAccessToken: () => useAuthStore.getState().accessToken,
  // Which session is signed in is shared by every tab; read it before renewing. (Storage reads are synchronous.)
  syncSession: () => {
    void useAuthStore.persist.rehydrate();
  },
  onRefreshed: ({ accessToken, sessionId, refreshToken }) => {
    setAccessToken(accessToken);
    useAuthStore.setState((state) => ({ accessToken, sessionId: sessionId ?? state.sessionId, refreshToken: sessionId ? null : (refreshToken ?? state.refreshToken) }));
  },
});
