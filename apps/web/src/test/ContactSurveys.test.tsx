import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { apiClient } from '../lib/api-client';
import { ContactSurveys } from '../features/contacts/ContactSurveys';

describe('ContactSurveys', () => {
  afterEach(() => vi.restoreAllMocks());

  it('creates a contact-bound invitation link with SMS and email actions', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [{ id: 'survey-1', name: 'رضایت', status: 'Active' }], responses: [] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ token: 'a'.repeat(64), url: `/app/survey/${'a'.repeat(64)}`, expiresInDays: 7 });
    render(<ContactSurveys contact={{ id: 'contact-1', name: 'سارا رضایی', phoneNumber: '09120000000', emailAddress: 'sara@example.test' }} />);
    fireEvent.change(await screen.findByLabelText('انتخاب نظرسنجی'), { target: { value: 'survey-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'ساخت لینک نظرسنجی' }));
    expect(await screen.findByText(new RegExp(`/app/survey/${'a'.repeat(64)}`))).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/BidarSurveyInvitation', { surveyId: 'survey-1', contactId: 'contact-1' });
    expect(screen.getByRole('link', { name: 'ارسال پیامک' })).toHaveAttribute('href', expect.stringContaining('sms:'));
    expect(screen.getByRole('link', { name: 'ارسال ایمیل' })).toHaveAttribute('href', expect.stringContaining('mailto:'));
  });
});
