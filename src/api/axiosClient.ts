import axios, { type InternalAxiosRequestConfig } from 'axios';
import { env } from '@/lib/constants';

// ormitech-api serves everything under /api/v1, so every path in the api modules is relative to that.
export const axiosClient = axios.create({
  baseURL: `${env.apiUrl.replace(/\/+$/, '')}/api/v1`,
  headers: { Accept: 'application/json' },
});

let accessToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

/** Called by `authStore` on login/logout/rehydrate — the client never reads the store directly to avoid a cycle. */
export function setAccessToken(token: string | null) {
  accessToken = token;
}

/** Called by `authStore` to register what "the session is no longer valid" means (clear state, redirect to /login). */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

axiosClient.interceptors.request.use(async (config) => {
  // The access token is held in memory only, so a freshly loaded page has none: renew first rather than send a call that must fail.
  if (!accessToken && canRenew() && !isAuthCall(config.url)) {
    try {
      await refreshSession('');
    } catch (refreshError) {
      endSessionIfRefused(refreshError);
      throw refreshError;
    }
  }
  if (accessToken) {
    config.headers.set('Authorization', `Bearer ${accessToken}`);
  }
  if (config.url?.startsWith('/admin/auth/')) {
    config.withCredentials = true;
    for (const [name, value] of Object.entries(cookieHeaders())) config.headers.set(name, value);
  }
  return config;
});

/** `sessionId` when the new refresh token went into the cookie, `refreshToken` when the API still answers with the token itself. */
export interface RenewedSession {
  accessToken: string;
  sessionId?: string;
  refreshToken?: string;
}

interface RefreshHandlers {
  /** Which cookie holds this session's refresh token, or null when signed out. The token itself is out of reach of scripts. */
  getSessionId: () => string | null;
  /** Only for a session that began before the cookie existed; its first renewal moves it into one. */
  getRefreshToken: () => string | null;
  /** Whether the session should outlive the browser window ("Remember me"). */
  isRemembered: () => boolean;
  /** The access token this tab holds now (the stored session is read first, so a token another tab renewed is seen). */
  getAccessToken: () => string | null;
  /** Re-reads the stored session into memory: another tab may have rotated the refresh token since this tab last looked. */
  syncSession: () => void;
  /** Stores the new token pair. */
  onRefreshed: (tokens: RenewedSession) => void;
}

let refreshHandlers: RefreshHandlers | null = null;

/** Called by `authStore` so this module can renew the session without importing the store (no cycle). */
export function setRefreshHandlers(handlers: RefreshHandlers | null) {
  refreshHandlers = handlers;
}

const canRenew = () => Boolean(refreshHandlers?.getSessionId() || refreshHandlers?.getRefreshToken());

/** Asks the API to keep the refresh token in the cookie, and says which session this is. */
function cookieHeaders(): Record<string, string> {
  const sessionId = refreshHandlers?.getSessionId();
  return { 'X-Session-Cookie': refreshHandlers?.isRemembered() === false ? 'session' : 'persist', ...(sessionId ? { 'X-Session-Id': sessionId } : {}) };
}

interface RefreshedTokens extends RenewedSession {
  renewedElsewhere?: boolean;
}

// One refresh at a time: requests that fail at the same moment wait for the same call. The API rotates refresh tokens (each works once, and
// presenting a used one ends the session), so two refreshes in parallel would sign the administrator out.
let refreshInFlight: Promise<RefreshedTokens> | null = null;

// The same rule across browser tabs: each tab keeps the session in its own memory, so one tab spending a token another tab already rotated
// ends the session. One tab at a time, and each reads the stored session before it spends the token.
async function withRefreshLock<T>(work: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  return locks?.request ? ((await locks.request('ormitech-admin-token-refresh', work)) as T) : work();
}

async function refreshSession(staleAccessToken: string): Promise<string> {
  const handlers = refreshHandlers;
  if (!handlers) throw new Error('No refresh handlers');
  refreshInFlight ??= withRefreshLock(async (): Promise<RefreshedTokens> => {
    handlers.syncSession();
    const current = handlers.getAccessToken();
    // Renewed while this call waited: use that token and spend nothing.
    if (current && current !== staleAccessToken) return { accessToken: current, renewedElsewhere: true };
    if (!canRenew()) throw new Error('No refresh token');
    const refreshToken = handlers.getRefreshToken();
    const response = await axios.post<{ data: RenewedSession }>(`${axiosClient.defaults.baseURL}/admin/auth/refresh`, refreshToken ? { refreshToken } : {}, {
      headers: { Accept: 'application/json', ...cookieHeaders() },
      withCredentials: true,
      timeout: 20_000,
    });
    return response.data.data;
  }).finally(() => {
    refreshInFlight = null;
  });

  const tokens = await refreshInFlight;
  if (!tokens?.accessToken) throw new Error('Refresh returned no token');
  if (!tokens.renewedElsewhere) handlers.onRefreshed({ accessToken: tokens.accessToken, sessionId: tokens.sessionId, refreshToken: tokens.refreshToken });
  // The request interceptor reads this, so the repeated call goes out with the new token whichever tab renewed it.
  setAccessToken(tokens.accessToken);
  return tokens.accessToken;
}

type RetriableConfig = InternalAxiosRequestConfig & { __retried?: boolean };

const isAuthCall = (url: string | undefined) => /\/admin\/auth\/(login|refresh|logout)/.test(url ?? '');

/** The API being unreachable, slow or erroring does not end the session: that one request fails and the next can succeed. */
function endSessionIfRefused(refreshError: unknown): void {
  const refused = axios.isAxiosError(refreshError) ? refreshError.response?.status : undefined;
  const unreachable = axios.isAxiosError(refreshError) && refused === undefined && !refreshError.request;
  if (refused !== undefined ? [400, 401, 403].includes(refused) : unreachable || !axios.isAxiosError(refreshError)) onUnauthorized?.();
}

axiosClient.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!axios.isAxiosError(error) || error.response?.status !== 401) return Promise.reject(error);

    const request = error.config as RetriableConfig | undefined;
    // The renewal a request was waiting for: `endSessionIfRefused` has already decided about the session.
    if (request?.url?.endsWith('/admin/auth/refresh')) return Promise.reject(error);
    // An access token lasts minutes; the session behind it lasts days. A 401 on a call made with a token means the token ran out, not
    // that the administrator is signed out: renew it and repeat the call once. Only the API refusing the refresh token ends the session.
    if (request && !request.__retried && !isAuthCall(request.url) && canRenew()) {
      request.__retried = true;
      let accessToken: string;
      try {
        accessToken = await refreshSession(String(request.headers?.get?.('Authorization') ?? '').replace(/^Bearer /, ''));
      } catch (refreshError) {
        endSessionIfRefused(refreshError);
        return Promise.reject(error);
      }
      request.headers.set('Authorization', `Bearer ${accessToken}`);
      return axiosClient.request(request);
    }

    onUnauthorized?.();
    return Promise.reject(error);
  },
);
