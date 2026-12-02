import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ContactBirthdaySmsSettings } from '../features/contacts/ContactBirthdaySmsSettings';
import { apiClient } from '../lib/api-client';

describe('ContactBirthdaySmsSettings', () => {
  it('assigns a birthday template to a contact and saves the birth date', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [{ id: 'template-1', name: 'تبریک تولد', isActive: true }] });
    const put = vi.spyOn(apiClient, 'put').mockResolvedValue({ id: 'contact-1' });
    render(<ContactBirthdaySmsSettings contactId="contact-1" />);
    fireEvent.change(await screen.findByLabelText('تاریخ تولد پیامکی'), { target: { value: '1990-06-01' } });
    fireEvent.change(screen.getByLabelText('قالب پیامک تولد'), { target: { value: 'template-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره تنظیم تولد' }));
    await waitFor(() => expect(put).toHaveBeenCalledWith('/Contact/contact-1', { birthDate: '1990-06-01', birthdaySmsTemplateId: 'template-1' }));
    expect(await screen.findByText('تنظیم تبریک تولد ذخیره شد.')).toBeInTheDocument();
  });
});
