import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { apiClient } from '../lib/api-client';
import { CustomFieldValuesEditor } from '../features/deals/components/CustomFieldValuesEditor';

describe('CustomFieldValuesEditor', () => {
  it('loads entity definitions, saves values, and updates existing values on subsequent edits', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.startsWith('/BidarCustomField?')
      ? { list: [{ id: 'field-1', label: 'نوع پرداخت مشتری', fieldKey: 'paymentType', fieldType: 'enum', options: ['نقدی', 'کارت به کارت'], isActive: true }] }
      : { list: [] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ success: true });
    render(<CustomFieldValuesEditor entityType="Opportunity" recordId="deal-1" />);

    fireEvent.change(await screen.findByLabelText('نوع پرداخت مشتری'), { target: { value: 'کارت به کارت' } });
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره فیلدهای سفارشی' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarCustomFieldValue/Opportunity/deal-1/save', { values: { paymentType: 'کارت به کارت' } }));

    fireEvent.change(screen.getByLabelText('نوع پرداخت مشتری'), { target: { value: 'نقدی' } });
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره فیلدهای سفارشی' }));
    await waitFor(() => expect(post).toHaveBeenLastCalledWith('/BidarCustomFieldValue/Opportunity/deal-1/save', { values: { paymentType: 'نقدی' } }));
  });

  it('restores the saved custom value after the profile editor reloads', async () => {
    let saved: { id: string; fieldKey: string; value: string } | undefined;
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.startsWith('/BidarCustomField?')
      ? { list: [{ id: 'field-1', label: 'نوع پرداخت مشتری', fieldKey: 'paymentType', fieldType: 'enum', options: ['نقدی', 'کارت به کارت'], isActive: true }] }
      : { list: saved ? [saved] : [] });
    vi.spyOn(apiClient, 'post').mockImplementation(async (_url: string, body?: unknown) => {
      const values = (body as { values: Record<string, string> }).values;
      saved = { id: 'value-1', fieldKey: 'paymentType', value: values.paymentType };
      return { success: true };
    });
    const first = render(<CustomFieldValuesEditor entityType="Opportunity" recordId="deal-1" />);
    fireEvent.change(await screen.findByLabelText('نوع پرداخت مشتری'), { target: { value: 'کارت به کارت' } });
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره فیلدهای سفارشی' }));
    await waitFor(() => expect(saved?.value).toBe('کارت به کارت'));
    first.unmount();
    render(<CustomFieldValuesEditor entityType="Opportunity" recordId="deal-1" />);
    expect(await screen.findByLabelText('نوع پرداخت مشتری')).toHaveValue('کارت به کارت');
  });
});
