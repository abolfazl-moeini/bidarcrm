import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../lib/api-client';
import { WooCommerceSettings } from '../features/settings/WooCommerceSettings';

describe('WooCommerceSettings', () => {
  afterEach(() => vi.restoreAllMocks());
  it('saves mapped stages and webhook secret without rendering secret responses', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.includes('settings')
      ? { enabled: false, storeUrl: '', storeId: '', statusMapping: {}, pipelineId: '', assignedUserId: '', abandonedDelayMinutes: 15, rialToTomanFactor: 0.1, autoCreateProducts: true, hasWebhookSecret: false, webhookSecretMasked: '' }
      : url.includes('/PipelineStage') ? { list: [{ id: 'stage', name: 'پردازش', pipelineId: 'pipe' }] }
      : url.includes('/User') ? { list: [] }
      : { list: [{ id: 'pipe', name: 'فروش' }] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ hasWebhookSecret: true, webhookSecretMasked: '••••••••' });
    render(<WooCommerceSettings />);
    fireEvent.change(await screen.findByLabelText('نشانی فروشگاه'), { target: { value: 'https://shop.example.test' } });
    fireEvent.change(screen.getByLabelText('شناسه فروشگاه'), { target: { value: 'shop' } });
    fireEvent.change(screen.getByLabelText('مرحله برای در حال پردازش'), { target: { value: 'stage' } });
    fireEvent.change(screen.getByLabelText('رمز وب‌هوک ووکامرس'), { target: { value: '12345678901234567890' } });
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره اتصال ووکامرس' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarWooCommerce/settings', expect.objectContaining({ storeId: 'shop', statusMapping: { processing: 'stage' } })));
    expect(screen.queryByDisplayValue('12345678901234567890')).not.toBeInTheDocument();
  });
});
