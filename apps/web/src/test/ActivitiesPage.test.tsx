import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { ActivitiesPage } from '../pages/ActivitiesPage';
import { ActivityItemRow } from '../features/activities/components/ActivityItemRow';
import { JalaliCalendarView } from '../features/activities/components/JalaliCalendarView';
import { ActivityCreateModal } from '../features/activities/components/ActivityCreateModal';
import { TaskKanbanBoard } from '../features/activities/components/TaskKanbanBoard';
import { WeeklyActivityView } from '../features/activities/components/WeeklyActivityView';
import { apiClient } from '../lib/api-client';
import { Task } from '../types/espocrm';

function renderWithClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
    },
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

describe('Activities & Jalali Calendar Management', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  const mockTasks: (Task & { type?: 'Task' | 'Call' | 'Meeting' })[] = [
    {
      id: 'task-1',
      name: 'تماس با مدیر خرید پتروشیمی',
      type: 'Call',
      status: 'Not Started',
      priority: 'Urgent',
      dateDue: '2026-11-22T10:00:00.000Z',
      accountName: 'پتروشیمی خلیج',
      contactName: 'مهندس اکبری',
    },
    {
      id: 'task-2',
      name: 'جلسه دمو و ارائه پروپوزال نرم‌افزار',
      type: 'Meeting',
      status: 'Not Started',
      priority: 'High',
      dateDue: '2026-11-23T14:00:00.000Z',
      accountName: 'بانک آینده',
    },
    {
      id: 'task-3',
      name: 'ارسال پیش‌فاکتور رسمی',
      type: 'Task',
      status: 'Completed',
      priority: 'Normal',
      dateDue: '2026-11-20T08:30:00.000Z',
      contactName: 'سارا کاظمی',
    },
  ];

  it('renders activities in hourly slots across the Persian week', () => {
    const onSelectActivity = vi.fn();
    render(<WeeklyActivityView activities={[{ ...mockTasks[0]!, dateStart: '2026-11-30 10:00:00' }]} anchorDate={new Date(2026, 10, 30)} onSelectActivity={onSelectActivity} />);
    const slot = screen.getByTestId('weekly-slot-2026-11-30-10');
    fireEvent.click(screen.getByRole('button', { name: 'تماس با مدیر خرید پتروشیمی' }));
    expect(slot).toContainElement(screen.getByRole('button', { name: 'تماس با مدیر خرید پتروشیمی' }));
    expect(onSelectActivity).toHaveBeenCalled();
  });

  describe('ActivityItemRow Component', () => {
    it('renders with .bidar-activity-row, shows details, and allows completion with next follow-up action', async () => {
      const onComplete = vi.fn();
      const onScheduleNext = vi.fn();

      render(
        <ActivityItemRow
          activity={mockTasks[0]!}
          onToggleComplete={onComplete}
          onScheduleNext={onScheduleNext}
        />
      );

      const row = screen.getByTestId('activity-row-task-1');
      expect(row).toHaveClass('bidar-activity-row');

      // Title & customer
      expect(screen.getByText('تماس با مدیر خرید پتروشیمی')).toBeInTheDocument();
      expect(screen.getByText(/پتروشیمی خلیج/)).toBeInTheDocument();

      // Priority badge
      expect(screen.getByText(/فوری|Urgent/i)).toBeInTheDocument();

      // Checkbox click
      const checkbox = screen.getByRole('checkbox');
      expect(checkbox).not.toBeChecked();

      fireEvent.click(checkbox);
      expect(onComplete).toHaveBeenCalledWith('task-1', true);
    });

    it('shows schedule next action button when activity is completed', () => {
      const onScheduleNext = vi.fn();
      render(
        <ActivityItemRow
          activity={mockTasks[2]!} // Status is 'Completed'
          onToggleComplete={vi.fn()}
          onScheduleNext={onScheduleNext}
        />
      );

      const nextActionBtn = screen.getByRole('button', { name: /تعریف کار بعدی|پیگیری بعدی/i });
      expect(nextActionBtn).toBeInTheDocument();

      fireEvent.click(nextActionBtn);
      expect(onScheduleNext).toHaveBeenCalledWith(mockTasks[2]!);
    });
  });

  describe('JalaliCalendarView Component', () => {
    it('renders Persian weekdays, current month title, and highlights days with activities', () => {
      render(
        <JalaliCalendarView
          activities={mockTasks}
          onSelectDate={vi.fn()}
          onSelectActivity={vi.fn()}
        />
      );

      // Check weekdays
      expect(screen.getByText('شنبه')).toBeInTheDocument();
      expect(screen.getByText('جمعه')).toBeInTheDocument();

      // Check calendar navigation buttons
      expect(screen.getByRole('button', { name: /ماه قبل/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /ماه بعد/i })).toBeInTheDocument();

      // Check current Shamsi month is rendered (e.g. آذر ۱۴۰۵)
      expect(screen.getByText(/۱۴۰۵/)).toBeInTheDocument();
    });
  });

  describe('ActivityCreateModal Component', () => {
    it('validates required title and submits POST on valid form', async () => {
      const onSuccess = vi.fn();
      const onClose = vi.fn();

      const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
        id: 'task-new',
        name: 'بررسی وضعیت قرارداد ابری',
        type: 'Task',
        priority: 'High',
        status: 'Not Started',
      });

      render(
        <ActivityCreateModal
          isOpen={true}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      );

      const submitBtn = screen.getByRole('button', { name: /ثبت فعالیت|ذخیره/i });

      // Initially empty -> shows validation error
      fireEvent.click(submitBtn);
      expect(screen.getByText(/عنوان فعالیت الزامی است/i)).toBeInTheDocument();

      // Fill form
      fireEvent.change(screen.getByPlaceholderText(/عنوان کار یا فعالیت/i), {
        target: { value: 'بررسی وضعیت قرارداد ابری' },
      });

      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(postSpy).toHaveBeenCalledWith('/Task', expect.objectContaining({
          name: 'بررسی وضعیت قرارداد ابری',
        }));
      });

      expect(onSuccess).toHaveBeenCalled();
    });

    it('resets form fields and error state when reopened or closed', () => {
      const { rerender } = render(
        <ActivityCreateModal
          isOpen={true}
          onClose={vi.fn()}
        />
      );

      // Trigger error and type input
      fireEvent.click(screen.getByRole('button', { name: /ثبت فعالیت|ذخیره/i }));
      expect(screen.getByText(/عنوان فعالیت الزامی است/i)).toBeInTheDocument();

      const input = screen.getByPlaceholderText(/عنوان کار یا فعالیت/i) as HTMLInputElement;
      fireEvent.change(input, { target: { value: 'پیش‌نویس کار' } });
      expect(input.value).toBe('پیش‌نویس کار');

      // Close modal
      rerender(
        <ActivityCreateModal
          isOpen={false}
          onClose={vi.fn()}
        />
      );

      // Reopen modal
      rerender(
        <ActivityCreateModal
          isOpen={true}
          onClose={vi.fn()}
        />
      );

      const reopenedInput = screen.getByPlaceholderText(/عنوان کار یا فعالیت/i) as HTMLInputElement;
      expect(reopenedInput.value).toBe('');
      expect(screen.queryByText(/عنوان فعالیت الزامی است/i)).not.toBeInTheDocument();
    });

    it('creates a recurring task series at the selected day interval', async () => {
      const post = vi.spyOn(apiClient, 'post').mockImplementation(async (_url: string, body?: unknown) => ({ id: `task-${(body as { dateEnd: string }).dateEnd}`, ...(body as object) }));
      render(<ActivityCreateModal isOpen onClose={vi.fn()} />);
      fireEvent.change(screen.getByPlaceholderText(/عنوان کار یا فعالیت/i), { target: { value: 'پیگیری دوره‌ای' } });
      fireEvent.change(screen.getByLabelText('تکرار فعالیت'), { target: { value: '7' } });
      fireEvent.change(screen.getByLabelText('تعداد تکرار'), { target: { value: '3' } });
      fireEvent.click(screen.getByRole('button', { name: /ثبت فعالیت|ذخیره/i }));
      await waitFor(() => expect(post).toHaveBeenCalledTimes(3));
      const dates = post.mock.calls.map((call) => (call[1] as { dateEnd: string }).dateEnd);
      expect(new Date(`${dates[1]!.slice(0, 10)}T00:00:00Z`).getTime() - new Date(`${dates[0]!.slice(0, 10)}T00:00:00Z`).getTime()).toBe(7 * 86400000);
      expect(new Date(`${dates[2]!.slice(0, 10)}T00:00:00Z`).getTime() - new Date(`${dates[1]!.slice(0, 10)}T00:00:00Z`).getTime()).toBe(7 * 86400000);
    });
  });

  describe('TaskKanbanBoard Component & Drag-and-Drop', () => {
    it('renders 3 columns with draggable cards and handles drop status transition', () => {
      const onUpdateStatus = vi.fn();
      render(
        <TaskKanbanBoard
          tasks={mockTasks as Task[]}
          onUpdateStatus={onUpdateStatus}
        />
      );

      // Verify columns
      expect(screen.getByText('انجام‌نشده')).toBeInTheDocument();
      expect(screen.getByText('در حال انجام')).toBeInTheDocument();
      expect(screen.getByText('تکمیل‌شده')).toBeInTheDocument();

      // Find draggable card
      const card = screen.getByText('تماس با مدیر خرید پتروشیمی').closest('[draggable="true"]');
      expect(card).toBeInTheDocument();
      expect(card).toHaveAttribute('draggable', 'true');

      // Simulate dragStart
      const dataTransfer = {
        setData: vi.fn(),
        getData: vi.fn().mockReturnValue('task-1'),
        dropEffect: 'move',
        effectAllowed: 'move',
      };

      fireEvent.dragStart(card!, { dataTransfer });
      expect(dataTransfer.setData).toHaveBeenCalledWith('text/plain', 'task-1');

      // Find 'در حال انجام' column container
      const targetColumn = screen.getByText('در حال انجام').closest('.rounded-2xl');
      expect(targetColumn).toBeInTheDocument();

      // Simulate dragOver and drop
      fireEvent.dragOver(targetColumn!, { dataTransfer });
      fireEvent.drop(targetColumn!, { dataTransfer });

      expect(onUpdateStatus).toHaveBeenCalledWith('task-1', 'Started');
    });

    it('supports arrow button progression between stages', () => {
      const onUpdateStatus = vi.fn();
      render(
        <TaskKanbanBoard
          tasks={mockTasks as Task[]}
          onUpdateStatus={onUpdateStatus}
        />
      );

      const nextButtons = screen.getAllByTitle('انتقال به مرحله بعد');
      expect(nextButtons.length).toBeGreaterThan(0);

      fireEvent.click(nextButtons[0]!);
      expect(onUpdateStatus).toHaveBeenCalledWith('task-1', 'Started');
    });
  });

  describe('ActivitiesPage Integration', () => {
    it('filters activities by type and clears advanced filters', async () => {
      vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url.startsWith('/Task')) return { list: [{ id: 'task-filter', name: 'کار پیگیری', status: 'Not Started', dateEnd: '2026-11-23' }] };
        if (url.startsWith('/Call')) return { list: [{ id: 'call-filter', name: 'تماس پیگیری', status: 'Planned', dateStart: '2026-11-23' }] };
        return { list: [] };
      });
      renderWithClient(<ActivitiesPage />);
      await screen.findByText('تماس پیگیری');
      fireEvent.change(screen.getByLabelText('فیلتر نوع فعالیت'), { target: { value: 'Call' } });
      expect(screen.getByText('تماس پیگیری')).toBeInTheDocument();
      expect(screen.queryByText('کار پیگیری')).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'حذف فیلترها' }));
      expect(screen.getByText('کار پیگیری')).toBeInTheDocument();
    });

    it('renders list view, toggles task completion with PATCH, and switches to Jalali calendar view', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValue({
        list: mockTasks,
        total: 3,
      });

      const patchSpy = vi.spyOn(apiClient, 'patch').mockResolvedValue({
        id: 'task-1',
        status: 'Completed',
      });

      renderWithClient(<ActivitiesPage />);

      // Wait for tasks to load
      await waitFor(() => {
        expect(screen.getByText('تماس با مدیر خرید پتروشیمی')).toBeInTheDocument();
        expect(screen.getByText('جلسه دمو و ارائه پروپوزال نرم‌افزار')).toBeInTheDocument();
      });

      // Complete the first task
      const checkboxes = screen.getAllByRole('checkbox');
      fireEvent.click(checkboxes[0]!);

      await waitFor(() => {
        expect(patchSpy).toHaveBeenCalledWith('/Task/task-1', {
          status: 'Completed',
        });
      });

      // Switch to Calendar view
      const calendarTabBtn = screen.getByRole('button', { name: /تقویم شمسی|نمای تقویم/i });
      fireEvent.click(calendarTabBtn);

      // Verify calendar view is visible
      await waitFor(() => {
        expect(screen.getByText('شنبه')).toBeInTheDocument();
        expect(screen.getByText('جمعه')).toBeInTheDocument();
      });
    });
  });
});
