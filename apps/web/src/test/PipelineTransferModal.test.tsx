import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PipelineTransferModal } from '../features/kanban/components/PipelineTransferModal';
import { apiClient } from '../lib/api-client';

describe('PipelineTransferModal', () => {
  it('loads target stages and transfers a deal to the selected pipeline and stage', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [{ id: 'stage-b', name: 'پیشنهاد', mappedStatus: 'Proposal' }] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'deal-1' });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><PipelineTransferModal dealId="deal-1" sourcePipelineId="pipe-a" pipelines={[{ id: 'pipe-a', name: 'فروش اصلی' }, { id: 'pipe-b', name: 'تمدید' }]} onClose={vi.fn()} onTransferred={vi.fn()} /></QueryClientProvider>);
    await screen.findByRole('option', { name: 'پیشنهاد' });
    fireEvent.change(screen.getByLabelText('مرحله کاریز'), { target: { value: 'stage-b' } });
    fireEvent.click(screen.getByRole('button', { name: 'منتقل شود' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarOpportunity/deal-1/movePipeline', { targetPipelineId: 'pipe-b', targetStageId: 'stage-b' }));
  });
});
