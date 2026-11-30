import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PipelineManagement } from '../features/settings/PipelineManagement';
import { apiClient } from '../lib/api-client';

describe('PipelineManagement', () => {
  it('creates a pipeline with ordered stages and win probabilities', async () => {
    const post = vi.spyOn(apiClient, 'post')
      .mockResolvedValueOnce({ id: 'pipeline-1' })
      .mockResolvedValueOnce({ id: 'stage-1' })
      .mockResolvedValueOnce({});
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });

    render(<PipelineManagement />);
    fireEvent.change(screen.getByLabelText('نام کاریز'), { target: { value: 'طراحی سایت' } });
    fireEvent.change(screen.getByLabelText('نام مرحله 1'), { target: { value: 'مذاکره' } });
    fireEvent.change(screen.getByLabelText('احتمال موفقیت مرحله 1'), { target: { value: '30' } });
    fireEvent.click(screen.getByRole('button', { name: 'ایجاد کاریز جدید' }));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(3));
    expect(post).toHaveBeenNthCalledWith(1, '/Pipeline', expect.objectContaining({ name: 'طراحی سایت', entityType: 'Opportunity' }));
    expect(post).toHaveBeenNthCalledWith(2, '/PipelineStage', expect.objectContaining({ name: 'مذاکره', pipelineId: 'pipeline-1', probability: 30 }));
    expect(post.mock.calls[1][1]).toMatchObject({ mappedStatus: 'Negotiation' });
    expect(post.mock.calls[1][1]).not.toHaveProperty('order');
    expect(post).toHaveBeenNthCalledWith(3, '/BidarPipeline/pipeline-1/reorderStages', { stageIds: ['stage-1'] });
  });

  it('requires a pipeline title and at least one named stage', () => {
    render(<PipelineManagement />);
    fireEvent.click(screen.getByRole('button', { name: 'ایجاد کاریز جدید' }));
    expect(screen.getByText('نام کاریز و حداقل یک مرحله الزامی است.')).toBeInTheDocument();
  });

  it('persists stages in the order selected by the manager', async () => {
    const post = vi.spyOn(apiClient, 'post')
      .mockResolvedValueOnce({ id: 'pipeline-1' })
      .mockResolvedValueOnce({ id: 'stage-2' })
      .mockResolvedValueOnce({ id: 'stage-1' })
      .mockResolvedValueOnce({});
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    render(<PipelineManagement />);
    fireEvent.change(screen.getByLabelText('نام کاریز'), { target: { value: 'فروش سازمانی' } });
    fireEvent.change(screen.getByLabelText('نام مرحله 1'), { target: { value: 'اول' } });
    fireEvent.click(screen.getByRole('button', { name: 'افزودن مرحله' }));
    fireEvent.change(screen.getByLabelText('نام مرحله 2'), { target: { value: 'دوم' } });
    fireEvent.click(screen.getByRole('button', { name: 'بالا بردن مرحله 2' }));
    fireEvent.click(screen.getByRole('button', { name: 'ایجاد کاریز جدید' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(4));
    expect(post.mock.calls[1][1]).toMatchObject({ name: 'دوم' });
    expect(post.mock.calls[2][1]).toMatchObject({ name: 'اول' });
    expect(post.mock.calls[3]).toEqual(['/BidarPipeline/pipeline-1/reorderStages', { stageIds: ['stage-2', 'stage-1'] }]);
  });

  it('keeps pipeline-provided stages when applying the custom stage order', async () => {
    const post = vi.spyOn(apiClient, 'post')
      .mockResolvedValueOnce({ id: 'pipeline-2' })
      .mockResolvedValueOnce({ id: 'stage-new' })
      .mockResolvedValueOnce({});
    vi.spyOn(apiClient, 'get').mockImplementation(async (path: string) => path.includes('PipelineStage')
      ? { list: [{ id: 'stage-new', pipelineId: 'pipeline-2' }, { id: 'pipeline-default-stage', pipelineId: 'pipeline-2' }] }
      : { list: [] });
    render(<PipelineManagement />);
    fireEvent.change(screen.getByLabelText('نام کاریز'), { target: { value: 'فروش ویژه' } });
    fireEvent.change(screen.getByLabelText('نام مرحله 1'), { target: { value: 'ارزیابی' } });
    fireEvent.click(screen.getByRole('button', { name: 'ایجاد کاریز جدید' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(3));
    expect(post).toHaveBeenNthCalledWith(3, '/BidarPipeline/pipeline-2/reorderStages', { stageIds: ['stage-new', 'pipeline-default-stage'] });
  });

  it('migrates deals before deleting an existing stage', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (path: string) => {
      if (path.startsWith('/Pipeline?')) return { list: [{ id: 'pipe-1', name: 'فروش', globalStaleDays: 20 }] };
      return { list: [
        { id: 'stage-a', name: 'مذاکره', probability: 40 },
        { id: 'stage-b', name: 'پیشنهاد', probability: 70 },
      ] };
    });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({});
    const remove = vi.spyOn(apiClient, 'delete').mockResolvedValue({});

    render(<PipelineManagement />);
    await screen.findByRole('option', { name: 'فروش' });
    fireEvent.change(screen.getByLabelText('کاریزهای موجود'), { target: { value: 'pipe-1' } });
    await screen.findByDisplayValue('مذاکره');
    fireEvent.click(screen.getByRole('button', { name: 'حذف مرحله 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'مهاجرت و حذف مرحله' }));

    await waitFor(() => expect(remove).toHaveBeenCalledWith('/PipelineStage/stage-a'));
    expect(post).toHaveBeenCalledWith('/BidarPipelineStage/stage-a/migrate', { targetStageId: 'stage-b' });
    expect(post.mock.invocationCallOrder[0]).toBeLessThan(remove.mock.invocationCallOrder[0]);
  });
});

describe('PipelineManagement hash persistence (§1)', () => {
  it('restores the previously edited pipeline from the URL hash', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (path: string) => {
      if (path.startsWith('/Pipeline?')) return { list: [{ id: 'pipe-9', name: 'کاریز شاخص' }] };
      return { list: [{ id: 'stage-9', name: 'عقد قرارداد', probability: 90 }] };
    });
    window.location.hash = 'tab=pipelines&pipeline=pipe-9';
    try {
      render(<PipelineManagement />);
      expect(await screen.findByDisplayValue('عقد قرارداد')).toBeInTheDocument();
    } finally {
      window.location.hash = '';
    }
  });
});
