import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { apiClient } from '../lib/api-client';
import { PublicSurveyPage } from '../pages/PublicSurveyPage';

describe('PublicSurveyPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('loads an invited survey and submits selected answer ids', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ name: 'رضایت مشتری', questions: [{ id: 'q1', prompt: 'از خدمات راضی بودید؟', required: true, options: [{ id: 'low', label: 'خیر' }, { id: 'high', label: 'بله' }] }] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'response-1' });
    render(<PublicSurveyPage token={'a'.repeat(64)} />);
    fireEvent.click(await screen.findByLabelText('بله'));
    fireEvent.click(screen.getByRole('button', { name: 'ثبت پاسخ' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith(`/BidarSurveyPublic/${'a'.repeat(64)}/response`, { answers: { q1: 'high' } }));
    expect(await screen.findByRole('status')).toHaveTextContent('پاسخ شما ثبت شد');
  });

  it('requires answers to required questions before sending', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ name: 'رضایت مشتری', questions: [{ id: 'q1', prompt: 'امتیاز؟', required: true, options: [{ id: 'yes', label: 'بله' }] }] });
    const post = vi.spyOn(apiClient, 'post');
    render(<PublicSurveyPage token={'b'.repeat(64)} />);
    fireEvent.click(await screen.findByRole('button', { name: 'ثبت پاسخ' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('پاسخ پرسش');
    expect(post).not.toHaveBeenCalled();
  });
});
