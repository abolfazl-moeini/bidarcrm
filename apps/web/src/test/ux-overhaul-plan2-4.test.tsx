import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

// Plan 2–4 gates: ui-mode, action-toast undo, tour + checklist, guarded convert.
describe('UX overhaul Plan 2 — dual-mode foundation', () => {
  it('toggles classic/modern and persists the choice', async () => {
    const { UiModeProvider, useUiMode } = await import('../lib/ui-mode');
    const Probe: React.FC = () => {
      const { mode, setMode } = useUiMode();
      return (
        <div>
          <span data-testid="mode">{mode}</span>
          <button type="button" onClick={() => setMode(mode === 'modern' ? 'classic' : 'modern')}>
            سوییچ نما
          </button>
        </div>
      );
    };
    localStorage.clear();
    render(
      <UiModeProvider>
        <Probe />
      </UiModeProvider>,
    );
    expect(screen.getByTestId('mode').textContent).toBe('modern');
    fireEvent.click(screen.getByRole('button', { name: 'سوییچ نما' }));
    expect(screen.getByTestId('mode').textContent).toBe('classic');
    expect(localStorage.getItem('bidar_ui_mode')).toBe('classic');
    expect(document.documentElement.getAttribute('data-ui-mode')).toBe('classic');
  });

  it('groups sidebar navigation in modern mode', async () => {
    const { UiModeProvider } = await import('../lib/ui-mode');
    const { Sidebar } = await import('../components/layout/Sidebar');
    localStorage.setItem('bidar_ui_mode', 'modern');
    const { container } = render(
      <UiModeProvider>
        <Sidebar currentPath="/dashboard" />
      </UiModeProvider>,
    );
    expect(container.querySelector('[data-testid="sidebar-group-daily"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="sidebar-group-insight"]')).not.toBeNull();
  });
});

describe('UX overhaul Plan 3 — undoable actions', () => {
  it('shows undo + next-step after lead conversion and can undo', async () => {
    const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query');
    const { ActionToastProvider } = await import('../components/common/ActionToastProvider');
    const { apiClient } = await import('../lib/api-client');
    vi.spyOn(apiClient, 'post').mockResolvedValue({ opportunityId: 'opp-1' });
    const { LeadsPage } = await import('../pages/LeadsPage');
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      list: [{ id: 'lead-1', name: 'سرنخ آزمایشی', status: 'New' }],
      total: 1,
    });
    const onNavigate = vi.fn();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <ActionToastProvider>
          <LeadsPage onNavigate={onNavigate} />
        </ActionToastProvider>
      </QueryClientProvider>,
    );
    const convert = await screen.findByRole('button', { name: /تبدیل به معامله/ });
    fireEvent.click(convert);
    const undo = await screen.findByRole('button', { name: /بازگردانی/ });
    expect(undo).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /مشاهده پرونده معامله/ })).toBeInTheDocument();
    fireEvent.click(undo);
    await waitFor(() => expect(screen.queryByRole('button', { name: /بازگردانی/ })).toBeNull());
    vi.restoreAllMocks();
  });
});

describe('UX overhaul Plan 4 — tour and empty guidance', () => {
  it('renders a dismissible guided tour with 45-second promise', async () => {
    const { GuidedTourOverlay } = await import('../components/common/GuidedTourOverlay');
    render(
      <GuidedTourOverlay
        steps={[{ target: '[data-tour="deals"]', title: 'کاریز', body: 'معامله‌ها را بکش و رها کن.' }]}
        onDone={() => {}}
      />,
    );
    expect(screen.getByText(/کاریز/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /رد کردن/ }));
    expect(screen.queryByText(/کاریز/)).toBeNull();
  });

  it('supports RTL arrow navigation in GuidedTourOverlay without closing on ArrowRight at step 0', async () => {
    const { GuidedTourOverlay } = await import('../components/common/GuidedTourOverlay');
    const onDone = vi.fn();
    render(
      <GuidedTourOverlay
        steps={[
          { target: '[data-tour="step1"]', title: 'گام یک', body: 'توضیح اول' },
          { target: '[data-tour="step2"]', title: 'گام دو', body: 'توضیح دوم' },
        ]}
        onDone={onDone}
      />,
    );
    expect(screen.getByText('گام یک')).toBeInTheDocument();
    // In RTL, ArrowRight at step 0 must stay on step 0 and NOT close the tour
    fireEvent.keyDown(document, { key: 'ArrowRight' });
    expect(onDone).not.toHaveBeenCalled();
    expect(screen.getByText('گام یک')).toBeInTheDocument();
    // In RTL, ArrowLeft advances to step 2
    fireEvent.keyDown(document, { key: 'ArrowLeft' });
    expect(screen.getByText('گام دو')).toBeInTheDocument();
  });

  it('shows actionable empty states with a primary CTA', async () => {
    const { EmptyState } = await import('../components/common/EmptyState');
    render(<EmptyState title="سرنخی نیست" hint="اولین سرنخ را بسازید." actionLabel="سرنخ جدید" onAction={() => {}} />);
    expect(screen.getByText('سرنخی نیست')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'سرنخ جدید' })).toBeInTheDocument();
  });
});
