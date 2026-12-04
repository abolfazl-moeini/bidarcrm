import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

// Plan 1 (P0) regression gates — must fail before fix, pass after.

describe('UX overhaul Plan 1 — header, dropdown, modal, forms', () => {
  it('keeps workspace title on one line and lets search shrink', async () => {
    const { AppShell } = await import('../components/layout/AppShell');
    const { container } = render(<AppShell currentPath="/dashboard" />);
    const title = container.querySelector('[data-testid="workspace-title"]') as HTMLElement | null;
    expect(title).not.toBeNull();
    expect(title?.className).toMatch(/whitespace-nowrap/);
    expect(title?.className).toMatch(/shrink-0/);
    const searchWrap = container.querySelector('[data-testid="header-search-wrap"]') as HTMLElement | null;
    expect(searchWrap).not.toBeNull();
    expect(searchWrap?.className).toMatch(/min-w-0/);
  });

  it('renders quick-add menu with explicit light/dark text and closes on Escape', async () => {
    const { UserNav } = await import('../components/layout/UserNav');
    render(<UserNav />);
    fireEvent.click(screen.getByRole('button', { name: /افزودن سریع/ }));
    const menu = screen.getByRole('menu');
    expect(menu.className).toMatch(/text-slate-800/);
    expect(menu.className).toMatch(/dark:text-slate-100/);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('closes quick-add menu on outside click', async () => {
    const { UserNav } = await import('../components/layout/UserNav');
    render(
      <div>
        <UserNav />
        <button type="button">بیرون</button>
      </div>,
    );
    fireEvent.click(screen.getByRole('button', { name: /افزودن سریع/ }));
    expect(screen.queryByRole('menu')).not.toBeNull();
    fireEvent.mouseDown(screen.getByRole('button', { name: 'بیرون' }));
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('renders dialogs through a body portal with no top offset', async () => {
    const { ModalPortal } = await import('../components/common/ModalPortal');
    render(
      <ModalPortal label="پنجره آزمایشی" onClose={() => {}}>
        <div>محتوا</div>
      </ModalPortal>,
    );
    const dialog = screen.getByRole('dialog', { name: 'پنجره آزمایشی' });
    expect(dialog.parentElement?.tagName).toBe('BODY');
    expect(dialog.className).toMatch(/(^|\s)m-0(\s|$)/);
  });

  it('form primitives carry explicit light/dark tokens', async () => {
    const { FormInput, FormSelect, FormTextarea } = await import('../components/common/forms');
    const { container } = render(
      <div>
        <FormInput aria-label="ورودی" />
        <FormSelect aria-label="گزینش">
          <option value="">انتخاب</option>
        </FormSelect>
        <FormTextarea aria-label="متن" />
      </div>,
    );
    const els = Array.from(container.querySelectorAll('input,select,textarea'));
    expect(els.length).toBe(3);
    for (const el of els) {
      expect(el.className).toMatch(/bg-white/);
      expect(el.className).toMatch(/dark:bg-slate-950/);
      expect(el.className).toMatch(/dark:text-slate-100/);
    }
  });

  it('saved-filters output columns render as spaced chips', async () => {
    vi.spyOn((await import('../lib/api-client')).apiClient, 'get').mockResolvedValue({ list: [] });
    const { SavedFiltersPanel } = await import('../features/saved-filters/SavedFiltersPanel');
    const { container } = render(<SavedFiltersPanel entityType="Opportunity" onApply={() => {}} />);
    const fieldset = container.querySelector('fieldset');
    expect(fieldset?.className).toMatch(/gap-2/);
    const chips = Array.from(container.querySelectorAll('fieldset label'));
    expect(chips.length).toBeGreaterThan(0);
    for (const chip of chips) {
      expect(chip.className).toMatch(/px-2\.5/);
      expect(chip.className).toMatch(/py-1\.5/);
      expect(chip.textContent).not.toMatch(/currencyCode|closeDate/);
    }
    vi.restoreAllMocks();
  });

  it('reservation submit lives in a dedicated full-width action row', async () => {
    const { ReservationsPage } = await import('../pages/ReservationsPage');
    const { container } = render(<ReservationsPage />);
    const submit = screen.getByRole('button', { name: 'ثبت رزرو' });
    const row = submit.parentElement as HTMLElement | null;
    expect(row?.className).toMatch(/col-span-full/);
    expect(row?.className).toMatch(/justify-end/);
    expect(container.querySelector('[data-testid="reservation-advanced"]')).not.toBeNull();
  });

  it('focuses first name in lead modal and labels inputs programmatically', async () => {
    const { LeadCreateModal } = await import('../features/leads/components/LeadCreateModal');
    render(<LeadCreateModal isOpen onClose={() => {}} />);
    const first = screen.getByLabelText('نام', { selector: 'input' }) as HTMLInputElement;
    const last = screen.getByLabelText(/نام خانوادگی/) as HTMLInputElement;
    expect(document.activeElement).toBe(first);
    expect(document.activeElement).not.toBe(last);
    expect(first.getAttribute('id')).toBeTruthy();
    expect(last.getAttribute('id')).toBeTruthy();

    // Regression: typing in lastName flips isDirty -> new guard.requestClose identity;
    // ModalPortal must NOT steal focus back to firstName.
    last.focus();
    fireEvent.change(last, { target: { value: 'احمدی' } });
    expect(document.activeElement).toBe(last);
  });

  it('closes quick-add menu when clicking its trigger button a second time', async () => {
    const { UserNav } = await import('../components/layout/UserNav');
    render(<UserNav />);
    const trigger = screen.getByRole('button', { name: /افزودن سریع/ });
    fireEvent.click(trigger);
    expect(screen.queryByRole('menu')).not.toBeNull();
    fireEvent.mouseDown(trigger);
    fireEvent.click(trigger);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('pauses ActionToast countdown while hovered without dismissing prematurely', async () => {
    vi.useFakeTimers();
    try {
      const { ActionToastProvider, useActionToast } = await import('../components/common/ActionToastProvider');
      const Trigger: React.FC = () => {
        const { notify } = useActionToast();
        return (
          <button type="button" onClick={() => notify({ message: 'تست توقف', durationMs: 2000 })}>
            اعلان
          </button>
        );
      };
      render(
        <ActionToastProvider>
          <Trigger />
        </ActionToastProvider>,
      );
      fireEvent.click(screen.getByRole('button', { name: 'اعلان' }));
      const toast = screen.getByRole('status');
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      fireEvent.mouseEnter(toast);
      act(() => {
        vi.advanceTimersByTime(5000);
      });
      expect(screen.getByRole('status')).toBeInTheDocument();
      fireEvent.mouseLeave(toast);
      act(() => {
        vi.advanceTimersByTime(1500);
      });
      expect(screen.queryByRole('status')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
