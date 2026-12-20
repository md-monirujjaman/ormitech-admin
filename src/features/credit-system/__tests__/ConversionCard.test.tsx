import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { axiosClient } from '@/api/axiosClient';
import { apiFailure, ok, renderWithClient } from '@/features/ai-catalog/__tests__/testUtils';
import { effectiveCredits, rateFromCreditValue } from '../conversion';
import { ConversionCard } from '../components/ConversionCard';
import { decided, settings } from './fixtures';
import type { CreditSettings } from '../types';

vi.mock('@/api/axiosClient', () => ({ axiosClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
const http = axiosClient as unknown as Record<'get' | 'post' | 'put' | 'patch' | 'delete', Mock>;
const serve = (current: CreditSettings) => http.get.mockImplementation(async (path: string) => {
  if (path === '/admin/ai/credit-settings') return ok(current);
  throw new Error(`unexpected GET ${path}`);
});
const input = (label: RegExp | string) => screen.getByLabelText(label) as HTMLInputElement;
const noop = () => undefined;

describe('conversion math', () => {
  it('a credit worth $0.001 is 1,000 credits per $1, and 20% on top is 1,200 (not 1,440)', () => {
    expect(rateFromCreditValue('0.001')).toBe('1000');
    expect(effectiveCredits('1000', '20')).toBe('1200');
    expect(effectiveCredits('1200', '20')).toBe('1440');
  });
  it('is exact, with no floats', () => {
    expect(rateFromCreditValue('0.0003')).toBe('3333.33333333');
    expect(effectiveCredits('3333.33333333', '0')).toBe('3333.3333');
    expect(effectiveCredits('1', '0.0001')).toBe('1');
    expect(rateFromCreditValue('0')).toBeNull();
    expect(rateFromCreditValue('x')).toBeNull();
  });
});

describe('ConversionCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    serve(settings());
  });

  it('starts empty and not set; the examples are placeholders, never values', async () => {
    renderWithClient(<ConversionCard canWrite onDirtyChange={noop} />);
    expect((await screen.findAllByText('Not set')).length).toBeGreaterThanOrEqual(3);
    expect(input(/^Rate/).value).toBe('');
    expect(input(/^Rate/).placeholder).toBe('e.g. 1000');
    expect(input('Currency of the provider cost').placeholder).toBe('e.g. USD');
  });

  it('fills USD, 20% and the rate that matches the credit value, shows 1,200, and saves all three together as text', async () => {
    serve(decided({ financial: { creditValueUsd: '0.001', roundingMode: 'half_up', decimalPlaces: 2, complete: true, missing: [] }, legacyConversion: { decided: false, creditsPerCostUnit: null, costCurrency: null, markupPercent: null, rounding: 'half_up', consistency: { status: 'not_comparable', detail: 'x' } } }));
    http.patch.mockResolvedValue(ok({}));
    renderWithClient(<ConversionCard canWrite onDirtyChange={noop} />);
    await screen.findByText(/matches a rate of/);
    await userEvent.click(screen.getByRole('button', { name: /Fill USD, 20% and the rate/ }));
    expect(input(/^Rate/).value).toBe('1000');
    expect(input('Currency of the provider cost').value).toBe('USD');
    expect(input('Markup (%)').value).toBe('20');
    expect(screen.getByText('1200')).toBeTruthy();
    expect(screen.queryByText(/markup is not counted twice/)).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Review changes' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(http.patch).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save conversion' }));
    await waitFor(() => expect(http.patch).toHaveBeenCalledWith('/admin/ai/credit-policy', { creditsPerCostUnit: '1000', costCurrency: 'USD', markupPercent: '20' }));
    expect(await screen.findByText('The credit conversion was saved.')).toBeTruthy();
  });

  it('warns when the rate already contains the markup, so it would be counted twice', async () => {
    serve(decided({ financial: { creditValueUsd: '0.001', roundingMode: 'half_up', decimalPlaces: 2, complete: true, missing: [] }, legacyConversion: { decided: true, creditsPerCostUnit: '1000', costCurrency: 'USD', markupPercent: '20', rounding: 'half_up', consistency: { status: 'consistent', detail: 'ok' } } }));
    renderWithClient(<ConversionCard canWrite onDirtyChange={noop} />);
    await screen.findByText(/matches a rate of/);
    await userEvent.clear(input(/^Rate/));
    await userEvent.type(input(/^Rate/), '1200');
    await userEvent.clear(input('Markup (%)'));
    await userEvent.type(input('Markup (%)'), '20');
    expect(await screen.findByText(/markup is not counted twice/)).toBeTruthy();
    expect(screen.getByText('1440')).toBeTruthy();
  });

  it('refuses invalid values on the page and sends nothing', async () => {
    renderWithClient(<ConversionCard canWrite onDirtyChange={noop} />);
    await screen.findByText(/Result|Fill all three/);
    await userEvent.type(input(/^Rate/), '0');
    await userEvent.type(input('Currency of the provider cost'), 'us');
    await userEvent.type(input('Markup (%)'), '-5');
    await userEvent.click(screen.getByRole('button', { name: 'Review changes' }));
    expect(await screen.findByText('A number above zero, such as 1000')).toBeTruthy();
    expect(screen.getByText(/three-letter upper-case code/)).toBeTruthy();
    expect(screen.getByText(/A percentage such as 20/)).toBeTruthy();
    expect(http.patch).not.toHaveBeenCalled();
  });

  it('says why a save was refused, in the dialog', async () => {
    http.patch.mockRejectedValue(apiFailure(409, 'Not now'));
    renderWithClient(<ConversionCard canWrite onDirtyChange={noop} />);
    await screen.findByText(/Fill all three/);
    await userEvent.type(input(/^Rate/), '1000');
    await userEvent.type(input('Currency of the provider cost'), 'USD');
    await userEvent.type(input('Markup (%)'), '20');
    await userEvent.click(screen.getByRole('button', { name: 'Review changes' }));
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Save conversion' }));
    expect(await screen.findByText(/Not now|could not be saved/)).toBeTruthy();
  });

  it('shows saved values and gives a read-only administrator no way to change them', async () => {
    serve(decided({ legacyConversion: { decided: true, creditsPerCostUnit: '1000', costCurrency: 'USD', markupPercent: '20', rounding: 'half_up', consistency: { status: 'consistent', detail: 'Both describe the same credit value.' } } }));
    renderWithClient(<ConversionCard canWrite={false} onDirtyChange={noop} />);
    expect(await screen.findByText('Set')).toBeTruthy();
    expect(input(/^Rate/).value).toBe('1000');
    expect(input(/^Rate/).disabled).toBe(true);
    expect(screen.queryByRole('button', { name: 'Review changes' })).toBeNull();
  });
});
