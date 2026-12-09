import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { apiFailure, ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import { contrast, isHexColor } from '../color';
import BrandingPage from '../pages/BrandingPage';
import LocalizationPage from '../pages/LocalizationPage';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn(), put: vi.fn() } }));
const granted = vi.hoisted(() => ({ write: true }));
vi.mock('@/hooks/usePermissions', () => ({ usePermissions: () => ({ can: () => granted.write }) }));
const http = axiosClient as unknown as Record<'get' | 'put', Mock>;
const wrap = (page: React.ReactElement) => renderWithClient(<MemoryRouter>{page}</MemoryRouter>);

const setting = (key: string, label: string, value: string | boolean, type: 'string' | 'boolean' = 'string', isCustom = false) => ({ key, type, label, description: '', value, default: value, isCustom });
const branding = () => [
  setting('branding.logo_url', 'Logo address', ''),
  setting('branding.primary_color', 'Brand colour', '#e10032'),
  setting('branding.tagline', 'Tagline', ''),
  setting('branding.show_powered_by', 'Show powered by', true, 'boolean'),
];

beforeEach(() => {
  vi.clearAllMocks();
  granted.write = true;
});

describe('colour helpers', () => {
  it('accepts hex only and reports contrast', () => {
    expect(isHexColor('#e10032')).toBe(true);
    expect(isHexColor('red')).toBe(false);
    expect(contrast('#ffffff')).toEqual({ onWhite: 1, onBlack: 21 });
    expect(contrast('#e10032').onWhite).toBeGreaterThan(4.5);
  });
});

describe('BrandingPage', () => {
  it('shows the current look as the default, with a preview and contrast', async () => {
    http.get.mockResolvedValue(ok(branding()));
    wrap(<BrandingPage />);
    expect(await screen.findByDisplayValue('#e10032')).toBeTruthy();
    expect(http.get).toHaveBeenCalledWith('/admin/settings', { params: { group: 'branding' } });
    expect(screen.getByText(/Contrast: .*on white/)).toBeTruthy();
    expect(screen.getByText('Built-in logo')).toBeTruthy();
  });

  it('warns about a colour that is hard to read', async () => {
    http.get.mockResolvedValue(ok(branding()));
    wrap(<BrandingPage />);
    const input = await screen.findByLabelText('Brand colour');
    await userEvent.clear(input);
    await userEvent.type(input, '#777777');
    expect(await screen.findByText(/hard to read/)).toBeTruthy();
  });

  it('saves only what changed and shows the API refusal for a bad value', async () => {
    http.get.mockResolvedValue(ok(branding()));
    http.put.mockRejectedValueOnce(apiFailure(400, 'Validation failed', [{ field: 'value', messages: ['Logo address must start with https://'] }]));
    wrap(<BrandingPage />);
    await userEvent.type(await screen.findByLabelText('Logo address'), 'http://cdn.example.com/a.png');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(http.put).toHaveBeenCalledTimes(1));
    expect(http.put).toHaveBeenCalledWith('/admin/settings/branding.logo_url', { value: 'http://cdn.example.com/a.png' });
    expect(await screen.findByRole('alert')).toBeTruthy();
  });

  it('saves the powered-by switch as a boolean', async () => {
    http.get.mockResolvedValue(ok(branding()));
    http.put.mockResolvedValueOnce(ok({}));
    wrap(<BrandingPage />);
    await userEvent.click(await screen.findByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(http.put).toHaveBeenCalledWith('/admin/settings/branding.show_powered_by', { value: false }));
  });

  it('is read-only without write permission', async () => {
    granted.write = false;
    http.get.mockResolvedValue(ok(branding()));
    wrap(<BrandingPage />);
    await screen.findByDisplayValue('#e10032');
    expect(screen.queryByRole('button', { name: /Save/ })).toBeNull();
    expect((screen.getByLabelText('Brand colour') as HTMLInputElement).disabled).toBe(true);
  });

  it('shows an error state when refused', async () => {
    http.get.mockRejectedValue(apiFailure(403, 'Forbidden'));
    wrap(<BrandingPage />);
    expect(await screen.findByText("Couldn't load the settings")).toBeTruthy();
  });
});

describe('LocalizationPage', () => {
  it('shows the API refusal when the default is not enabled', async () => {
    http.get.mockResolvedValue(ok([setting('localization.default_language', 'Default language', 'en'), setting('localization.enabled_languages', 'Enabled languages', 'en')]));
    http.put.mockRejectedValueOnce(apiFailure(400, 'Validation failed', [{ field: 'value', messages: ['bn is not an enabled language. Enable it first.'] }]));
    wrap(<LocalizationPage />);
    const input = await screen.findByLabelText('Default language');
    await userEvent.clear(input);
    await userEvent.type(input, 'bn');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText(/Enable it first/)).toBeTruthy();
    expect(http.get).toHaveBeenCalledWith('/admin/settings', { params: { group: 'localization' } });
  });
});
