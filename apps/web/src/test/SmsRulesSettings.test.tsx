import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SmsRulesSettings } from '../features/settings/SmsRulesSettings';
import { apiClient } from '../lib/api-client';

describe('SmsRulesSettings', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('loads rules and creates a keyword auto-reply rule', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'rule-1', name: 'لغو', keyword: 'لغو', replyText: 'درخواست ثبت شد', isActive: true });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><SmsRulesSettings /></QueryClientProvider>);

    expect(await screen.findByRole('region', { name: 'قوانین پیامک ورودی' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('نام قانون'), { target: { value: 'لغو' } });
    fireEvent.change(screen.getByLabelText('کلیدواژه ورودی'), { target: { value: 'لغو' } });
    fireEvent.change(screen.getByLabelText('پاسخ خودکار'), { target: { value: 'درخواست ثبت شد' } });
    fireEvent.click(screen.getByLabelText('ثبت فرستنده در مخاطبان'));
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره قانون پیامک' }));

    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarSmsRule', expect.objectContaining({ keyword: 'لغو', replyText: 'درخواست ثبت شد', isActive: true, addSender: true })));
    expect(get).toHaveBeenCalledWith('/BidarSmsRule?maxSize=50');
  });

});
