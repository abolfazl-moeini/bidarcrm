import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { apiClient } from '../lib/api-client';
import { PublicUserActivationPage } from '../pages/PublicUserActivationPage';

describe('PublicUserActivationPage', () => {
  it('sets a password and activates the invited account using the SMS code', async () => {
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ activated: true });
    render(<PublicUserActivationPage invitationId="invite-1" />);
    fireEvent.change(screen.getByLabelText('کد پیامکی'), { target: { value: '123456' } });
    fireEvent.change(screen.getByLabelText('گذرواژه جدید'), { target: { value: 'long-password-123' } });
    fireEvent.click(screen.getByRole('button', { name: 'فعال‌سازی حساب' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarUserInvitation/invite-1/activate', { code: '123456', password: 'long-password-123' }));
    expect(await screen.findByRole('status')).toHaveTextContent('حساب شما فعال شد');
  });
});
