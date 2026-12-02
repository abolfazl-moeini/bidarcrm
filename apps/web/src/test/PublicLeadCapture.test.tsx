import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AppContent } from '../App';

vi.mock('../features/auth/hooks/useAuth', () => ({
  useAuth: () => ({
    isAuthenticated: false,
    checkAuth: vi.fn().mockResolvedValue(undefined),
  }),
}));

describe('PublicLeadCapture (/lead-capture)', () => {
  beforeEach(() => {
    window.history.pushState(null, '', '/lead-capture?formTitle=%D9%85%D8%B4%D8%A7%D9%88%D8%B1%D9%87');
  });

  it('renders public lead capture form instead of login page when unauthenticated', () => {
    render(<AppContent />);
    expect(screen.queryByText(/ورود به سامانه/i)).not.toBeInTheDocument();
    expect(screen.getByText('مشاوره')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/نام و نام خانوادگی/i)).toBeInTheDocument();
  });

  it('queues a lead offline and syncs it after the connection returns', async () => {
    window.localStorage.clear();
    const fetchMock = vi.fn().mockRejectedValueOnce(new TypeError('offline'));
    vi.stubGlobal('fetch', fetchMock);
    render(<AppContent />);
    fireEvent.change(screen.getByPlaceholderText('نام و نام خانوادگی'), { target: { value: 'سارا رضایی' } });
    fireEvent.change(screen.getByPlaceholderText('09123456789'), { target: { value: '09120000000' } });
    fireEvent.click(screen.getByRole('button', { name: /ثبت درخواست/i }));
    expect(await screen.findByText(/ثبت آفلاین شد/)).toBeInTheDocument();
    const queued = JSON.parse(window.localStorage.getItem('bidar_offline_leads') || '[]');
    expect(queued).toHaveLength(1);
    expect(queued[0].externalId).toBeTruthy();
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1] && (fetchMock.mock.calls[0]?.[1] as RequestInit).body)).externalId).toBe(queued[0].externalId);
    fetchMock.mockResolvedValue({ ok: true });
    fireEvent(window, new Event('online'));
    await waitFor(() => expect(JSON.parse(window.localStorage.getItem('bidar_offline_leads') || '[]')).toHaveLength(0));
  });
});
