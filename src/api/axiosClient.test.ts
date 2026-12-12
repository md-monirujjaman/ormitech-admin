import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axiosClient, setAccessToken, setRefreshHandlers, setUnauthorizedHandler } from './axiosClient';

/** Answers each call from the Authorization header it carries: tokens in `good` succeed, any other is a 401. */
function serve(good: string[]) {
  const seen: Array<string | undefined> = [];
  axiosClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const auth = String(config.headers.get('Authorization') ?? '');
    seen.push(auth);
    const ok = good.some((token) => auth === `Bearer ${token}`);
    const response = { data: { data: config.url }, status: ok ? 200 : 401, statusText: '', headers: {}, config };
    if (ok) return response;
    throw new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', config, {}, response);
  };
  return seen;
}

describe('admin session renewal', () => {
  let tokens: { accessToken: string; refreshToken: string };
  let unauthorized: ReturnType<typeof vi.fn>;
  let sync: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    tokens = { accessToken: 'old', refreshToken: 'r1' };
    unauthorized = vi.fn();
    sync = vi.fn();
    setAccessToken('old');
    setUnauthorizedHandler(unauthorized);
    setRefreshHandlers({
      getRefreshToken: () => tokens.refreshToken,
      getAccessToken: () => tokens.accessToken,
      syncSession: sync,
      onRefreshed: (next) => {
        tokens = next;
        setAccessToken(next.accessToken);
      },
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    setRefreshHandlers(null);
    setUnauthorizedHandler(null);
    setAccessToken(null);
  });

  it('renews an expired access token and repeats the call instead of signing out', async () => {
    const post = vi.spyOn(axios, 'post').mockResolvedValue({ data: { data: { accessToken: 'new', refreshToken: 'r2' } } });
    const seen = serve(['new']);
    await expect(axiosClient.get('/admin/organizations')).resolves.toMatchObject({ status: 200 });
    expect(seen).toEqual(['Bearer old', 'Bearer new']);
    expect(post).toHaveBeenCalledTimes(1);
    expect(tokens).toEqual({ accessToken: 'new', refreshToken: 'r2' });
    expect(unauthorized).not.toHaveBeenCalled();
  });

  it('shares one renewal between calls that fail together', async () => {
    const post = vi
      .spyOn(axios, 'post')
      .mockImplementation(() => new Promise((resolve) => setTimeout(() => resolve({ data: { data: { accessToken: 'new', refreshToken: 'r2' } } }), 10)));
    serve(['new']);
    await Promise.all([axiosClient.get('/a'), axiosClient.get('/b'), axiosClient.get('/c')]);
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('spends nothing when another tab has already renewed the session', async () => {
    const post = vi.spyOn(axios, 'post');
    sync.mockImplementation(() => {
      tokens = { accessToken: 'from-other-tab', refreshToken: 'rotated-elsewhere' };
    });
    const seen = serve(['from-other-tab']);
    await axiosClient.get('/admin/organizations');
    expect(post).not.toHaveBeenCalled();
    expect(seen).toEqual(['Bearer old', 'Bearer from-other-tab']);
    expect(unauthorized).not.toHaveBeenCalled();
  });

  it('signs out only when the API refuses the refresh token', async () => {
    vi.spyOn(axios, 'post').mockRejectedValue(new AxiosError('no', 'ERR_BAD_REQUEST', undefined, {}, { status: 401, data: {}, statusText: '', headers: {}, config: {} as InternalAxiosRequestConfig }));
    serve([]);
    await expect(axiosClient.get('/admin/organizations')).rejects.toBeTruthy();
    expect(unauthorized).toHaveBeenCalledTimes(1);
  });

  it('stays signed in when the API is erroring during the renewal', async () => {
    vi.spyOn(axios, 'post').mockRejectedValue(new AxiosError('boom', 'ERR_BAD_RESPONSE', undefined, {}, { status: 503, data: {}, statusText: '', headers: {}, config: {} as InternalAxiosRequestConfig }));
    serve([]);
    await expect(axiosClient.get('/admin/organizations')).rejects.toBeTruthy();
    expect(unauthorized).not.toHaveBeenCalled();
  });

  it('does not try to renew a failed sign-in', async () => {
    const post = vi.spyOn(axios, 'post');
    serve([]);
    await expect(axiosClient.post('/admin/auth/login', {})).rejects.toBeTruthy();
    expect(post).not.toHaveBeenCalled();
  });
});
