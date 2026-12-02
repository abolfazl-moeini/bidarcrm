import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../lib/api-client';
import { RecordHistory } from '../features/history/RecordHistory';

describe('RecordHistory', () => {
  afterEach(() => vi.restoreAllMocks());
  it('shows only the selected record history returned by ACL-filtered history API', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [
      { id: '1', targetId: 'contact-1', targetType: 'Contact', actionName: 'ویرایش نام', userName: 'مریم' },
      { id: '2', targetId: 'other', targetType: 'Contact', actionName: 'تغییر محرمانه' },
    ] });
    render(<RecordHistory entityType="Contact" recordId="contact-1" />);
    expect(await screen.findByText('ویرایش نام')).toBeInTheDocument();
    expect(screen.queryByText('تغییر محرمانه')).not.toBeInTheDocument();
  });

  it('supports opportunity history for the deal detail record', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [
      { id: 'deal-event', targetId: 'deal-1', targetType: 'Opportunity', actionName: 'ویرایش مبلغ', userName: 'مریم' },
    ] });
    render(<RecordHistory entityType="Opportunity" recordId="deal-1" />);
    expect(await screen.findByText('ویرایش مبلغ')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/ActionHistoryRecord?maxSize=200&orderBy=createdAt&order=desc');
  });
});
