import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { apiClient } from '../lib/api-client';
import { CurrencySettings } from '../features/settings/CurrencySettings';

describe('CurrencySettings', () => {
  afterEach(() => vi.restoreAllMocks());

  it('validates and saves an ISO currency with exchange rate and decimal precision', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'usd-1' });
    render(<CurrencySettings />);
    fireEvent.change(screen.getByLabelText('نام ارز'), { target: { value: 'دلار آمریکا' } });
    fireEvent.change(screen.getByLabelText('کد ایزو'), { target: { value: 'usd' } });
    fireEvent.change(screen.getByLabelText('نرخ ارز'), { target: { value: '500000' } });
    fireEvent.change(screen.getByLabelText('دقت اعشار'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'افزودن ارز' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarCurrency', { name: 'دلار آمریکا', code: 'USD', exchangeRate: 500000, precision: 2, isBase: false, isActive: true }));
  });

  it('rejects an invalid code and precision before sending a request', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    const post = vi.spyOn(apiClient, 'post');
    render(<CurrencySettings />);
    fireEvent.change(screen.getByLabelText('نام ارز'), { target: { value: 'دلار' } });
    fireEvent.change(screen.getByLabelText('کد ایزو'), { target: { value: 'US' } });
    fireEvent.change(screen.getByLabelText('دقت اعشار'), { target: { value: '8' } });
    fireEvent.click(screen.getByRole('button', { name: 'افزودن ارز' }));
    expect(await screen.findByRole('status')).toHaveTextContent('کد سه‌حرفی');
    expect(post).not.toHaveBeenCalled();
  });
});
