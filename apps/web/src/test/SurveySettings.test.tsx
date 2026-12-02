import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { apiClient } from '../lib/api-client';
import { SurveySettings } from '../features/settings/SurveySettings';

describe('SurveySettings', () => {
  afterEach(() => vi.restoreAllMocks());

  it('creates an active survey with weighted answers and displays aggregated results', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (endpoint: string) => endpoint === '/BidarSurveyAdmin'
      ? { list: [{ id: 'survey-1', name: 'رضایت مشتری', status: 'Active', questions: [] }] }
      : { aggregate: { responses: 2, averageScore: 3.5, averagePercentage: 87.5 }, list: [{ id: 'response-1', contactId: 'contact-1', score: 7, maxScore: 8, percentage: 87.5, submittedAt: '2026-11-30 10:00:00' }] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'survey-1' });
    render(<SurveySettings />);
    fireEvent.change(screen.getByLabelText('نام نظرسنجی'), { target: { value: 'رضایت مشتری' } });
    fireEvent.change(screen.getByLabelText('وضعیت نظرسنجی'), { target: { value: 'Active' } });
    fireEvent.change(screen.getByLabelText('متن پرسش 1'), { target: { value: 'از خدمات راضی بودید؟' } });
    fireEvent.change(screen.getByLabelText('گزینه 1 پرسش 1'), { target: { value: 'خیر' } });
    fireEvent.change(screen.getByLabelText('وزن گزینه 1 پرسش 1'), { target: { value: '0' } });
    fireEvent.change(screen.getByLabelText('گزینه 2 پرسش 1'), { target: { value: 'بله' } });
    fireEvent.change(screen.getByLabelText('وزن گزینه 2 پرسش 1'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره نظرسنجی' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarSurvey', expect.objectContaining({
      name: 'رضایت مشتری', status: 'Active', questions: [{ id: 'question-1', prompt: 'از خدمات راضی بودید؟', required: true, options: [{ id: 'question-1-option-1', label: 'خیر', score: 0 }, { id: 'question-1-option-2', label: 'بله', score: 4 }] }],
    })));
    fireEvent.click(await screen.findByRole('button', { name: 'نتیجه نظرسنجی' }));
    expect(await screen.findByText(/رضایت میانگین: ۸۷\.۵٪/)).toBeInTheDocument();
  });

  it('requires a prompt and weighted answer options', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    const post = vi.spyOn(apiClient, 'post');
    render(<SurveySettings />);
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره نظرسنجی' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('نام نظرسنجی را وارد کنید');
    expect(post).not.toHaveBeenCalled();
  });

  it('does not create a named survey with empty question or option definitions', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    const post = vi.spyOn(apiClient, 'post');
    render(<SurveySettings />);
    fireEvent.change(screen.getByLabelText('نام نظرسنجی'), { target: { value: 'رضایت' } });
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره نظرسنجی' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('هر پرسش به متن و دست‌کم دو گزینه');
    expect(post).not.toHaveBeenCalled();
  });
});
