import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdminUser } from '@/types/auth';
import { useAuthStore } from './authStore';

const admin = { id: 'a1', name: 'Test', email: 'a@example.test', roles: ['SUPER_ADMIN'], permissions: [] } as unknown as AdminUser;
const KEY = 'ormitech-admin-auth';
const stored = () => (localStorage.getItem(KEY) ?? '') + (sessionStorage.getItem(KEY) ?? '');
const writeStored = (state: Record<string, unknown>) => localStorage.setItem(KEY, JSON.stringify({ state: { admin, isAuthenticated: true, ...state }, version: 0 }));

/** This test environment has no browser storage of its own. */
function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    getItem: (name) => values.get(name) ?? null,
    setItem: (name, value) => void values.set(name, value),
    removeItem: (name) => void values.delete(name),
    clear: () => values.clear(),
    key: (index) => [...values.keys()][index] ?? null,
    get length() {
      return values.size;
    },
  };
}

describe('admin session storage', () => {
  beforeAll(() => {
    vi.stubGlobal('localStorage', memoryStorage());
    vi.stubGlobal('sessionStorage', memoryStorage());
  });
  afterAll(() => vi.unstubAllGlobals());
  beforeEach(() => useAuthStore.getState().logout());

  it('never writes a token to browser storage', () => {
    useAuthStore.getState().setSession({ admin, accessToken: 'access-secret', sessionId: 's1', expiresAt: '' });
    expect(useAuthStore.getState()).toMatchObject({ accessToken: 'access-secret', isAuthenticated: true });
    expect(stored()).toContain('s1');
    expect(stored()).not.toMatch(/access-secret|accessToken|refreshToken/);
  });

  it('carries over a session from before the cookie without its access token', async () => {
    writeStored({ accessToken: 'old-access', refreshToken: 'old-refresh' });
    await useAuthStore.persist.rehydrate();
    expect(useAuthStore.getState()).toMatchObject({ isAuthenticated: true, refreshToken: 'old-refresh', accessToken: null });
  });

  it('drops the access token when another tab signed in to another session, and keeps it otherwise', async () => {
    useAuthStore.getState().setSession({ admin, accessToken: 'mine', sessionId: 's1', expiresAt: '' });
    await useAuthStore.persist.rehydrate();
    expect(useAuthStore.getState().accessToken).toBe('mine');
    writeStored({ sessionId: 's2' });
    await useAuthStore.persist.rehydrate();
    expect(useAuthStore.getState()).toMatchObject({ accessToken: null, sessionId: 's2' });
  });

  it('treats a stored sign-in with nothing to renew it as signed out', async () => {
    writeStored({});
    await useAuthStore.persist.rehydrate();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });
});
