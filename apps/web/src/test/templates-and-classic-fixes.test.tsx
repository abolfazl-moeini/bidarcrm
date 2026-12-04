import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { UiModeProvider } from '../lib/ui-mode';
import { AppShell } from '../components/layout/AppShell';
import { JalaliDateInput } from '../components/common/JalaliDateInput';
import { SettingsPage } from '../pages/SettingsPage';
import { ReportsPage } from '../pages/ReportsPage';
import { NotesFeedPage } from '../pages/NotesFeedPage';
import { apiClient } from '../lib/api-client';

vi.mock('../features/auth/usePermissions', () => ({
  usePermissions: () => ({ canReadCareCards: true, isLoading: false }),
}));

describe('Decoupled Classic vs Modern Templates & Classic UI Fixes', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders completely separate ClassicShell vs ModernShell templates based on UiMode', () => {
    const { container, unmount } = render(
      <UiModeProvider initialMode="classic">
        <AppShell currentPath="/dashboard">
          <div>محتوای کلاسیک</div>
        </AppShell>
      </UiModeProvider>,
    );
    expect(container.querySelector('[data-template="classic"]')).toBeInTheDocument();
    expect(container.querySelector('[data-template="modern"]')).not.toBeInTheDocument();
    unmount();

    const { container: modernContainer } = render(
      <UiModeProvider initialMode="modern">
        <AppShell currentPath="/dashboard">
          <div>محتوای مدرن</div>
        </AppShell>
      </UiModeProvider>,
    );
    expect(modernContainer.querySelector('[data-template="modern"]')).toBeInTheDocument();
    expect(modernContainer.querySelector('[data-template="classic"]')).not.toBeInTheDocument();
    expect(screen.getByText(/جستجوی سریع یا اجرای دستور/)).toBeInTheDocument();
  });

  it('opens Jalali calendar popover and emits ISO date when format="iso"', () => {
    const onChange = vi.fn();
    render(<JalaliDateInput value="" onChange={onChange} format="iso" ariaLabel="تاریخ تست" />);
    fireEvent.click(screen.getByRole('button', { name: 'باز کردن تقویم شمسی' }));
    expect(screen.getByRole('dialog', { name: 'تقویم شمسی' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'امروز' }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0]?.[0]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('renders grouped vertical Settings sidebar with live search instead of horizontal scrolling tabs', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    render(<SettingsPage />);
    expect(screen.getByRole('complementary', { name: 'فهرست بخش‌های تنظیمات' })).toBeInTheDocument();
    const searchInput = screen.getByLabelText('جستجو در تنظیمات');
    fireEvent.change(searchInput, { target: { value: 'نظرسنجی' } });
    expect(screen.getByRole('button', { name: 'نظرسنجی' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'رزرواسیون' })).not.toBeInTheDocument();
  });

  it('keeps secondary report filters collapsed behind the Filters toggle button by default', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <ReportsPage />
      </QueryClientProvider>,
    );
    expect(screen.queryByLabelText('فیلتر کارشناس گزارش')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /فیلترها/ }));
    expect(screen.getByLabelText('فیلتر کارشناس گزارش')).toBeInTheDocument();
    expect(screen.getByLabelText('شروع بازه جلالی گزارش')).toBeInTheDocument();
  });

  it('paginates long Notes feeds to prevent excessive vertical scroll', async () => {
    const manyNotes = Array.from({ length: 25 }, (_, i) => ({
      id: `n-${i + 1}`,
      post: `یادداشت شماره ${i + 1}`,
      parentType: 'Opportunity',
      parentName: `معامله ${i + 1}`,
    }));
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) =>
      url.startsWith('/BidarNoteHashtag') ? { list: [] } : { list: manyNotes },
    );
    render(<NotesFeedPage />);
    expect(await screen.findByText('یادداشت شماره 1')).toBeInTheDocument();
    expect(screen.queryByText('یادداشت شماره 20')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /نمایش یادداشت‌های بیشتر/ }));
    expect(screen.getByText('یادداشت شماره 20')).toBeInTheDocument();
  });
});
