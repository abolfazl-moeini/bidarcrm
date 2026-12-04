import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { AppShell } from '../components/layout/AppShell';
import { authStore } from '../features/auth/authStore';

describe('AppShell Component & Layout Structure', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders all primary sidebar navigation items in Persian', () => {
    vi.spyOn(authStore, 'getState').mockReturnValue({
      user: { id: '1', userName: 'sales_rep', name: 'کارشناس فروش', isAdmin: false },
      token: 'valid-token',
      isAuthenticated: true,
      isLoading: false,
      error: null,
    });

    render(
      <AppShell>
        <div>محتوای تست</div>
      </AppShell>
    );

    // Scoped to the nav landmark: the modern header also shows the active page title.
    const nav = within(screen.getByRole('navigation', { name: 'ناوبری اصلی' }));
    expect(nav.getByText(/داشبورد/i)).toBeInTheDocument();
    expect(nav.getByText(/کاریز معاملات/i)).toBeInTheDocument();
    expect(nav.getByText(/مخاطبان/i)).toBeInTheDocument();
    expect(nav.getByText(/شرکت‌ها/i)).toBeInTheDocument();
    expect(nav.getByText(/فعالیت‌ها و تقویم/i)).toBeInTheDocument();
    expect(screen.getByText('محتوای تست')).toBeInTheDocument();
  });

  it('renders admin panel link when user has admin role', () => {
    vi.spyOn(authStore, 'getState').mockReturnValue({
      user: { id: '1', userName: 'admin', name: 'مدیر کل سیستم', isAdmin: true },
      token: 'valid-token',
      isAuthenticated: true,
      isLoading: false,
      error: null,
    });

    render(
      <AppShell>
        <div>صفحه اصلی</div>
      </AppShell>
    );

    const adminLink = screen.getByRole('link', { name: /تنظیمات سیستم|پنل مدیریت/i });
    expect(adminLink).toBeInTheDocument();
    expect(adminLink).toHaveAttribute('href', '/admin');
    expect(adminLink).toHaveAttribute('target', '_self');
  });

  it('does NOT render admin panel link when user is not an admin', () => {
    vi.spyOn(authStore, 'getState').mockReturnValue({
      user: { id: '2', userName: 'regular_user', name: 'کاربر عادی', isAdmin: false },
      token: 'valid-token',
      isAuthenticated: true,
      isLoading: false,
      error: null,
    });

    render(
      <AppShell>
        <div>صفحه عادی</div>
      </AppShell>
    );

    const adminLink = screen.queryByRole('link', { name: /تنظیمات سیستم|پنل مدیریت/i });
    expect(adminLink).not.toBeInTheDocument();
  });

  it('focuses the command-palette search on Ctrl+K and Cmd+K keyboard shortcuts', () => {
    vi.spyOn(authStore, 'getState').mockReturnValue({
      user: { id: '1', userName: 'admin', name: 'مدیر سیستم', isAdmin: true },
      token: 'valid-token',
      isAuthenticated: true,
      isLoading: false,
      error: null,
    });

    render(
      <AppShell>
        <div>تست کیبورد</div>
      </AppShell>
    );

    // Palette is closed until invoked — no search field in the DOM yet.
    expect(screen.queryByRole('textbox')).toBeNull();

    // Simulate Ctrl+K → palette opens with a focused search field.
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    const searchInput = screen.getByRole('textbox');
    expect(document.activeElement).toBe(searchInput);

    // Dismiss via the ESC button, then Cmd+K reopens it focused.
    fireEvent.click(screen.getByRole('button', { name: 'ESC' }));
    expect(screen.queryByRole('textbox')).toBeNull();

    fireEvent.keyDown(window, { key: 'k', metaKey: true });
    expect(document.activeElement).toBe(screen.getByRole('textbox'));
  });

  it('displays user name in header and executes logout when clicking logout button', () => {
    const logoutSpy = vi.spyOn(authStore, 'logout').mockResolvedValue();

    vi.spyOn(authStore, 'getState').mockReturnValue({
      user: { id: '1', userName: 'abolfazl', name: 'ابوالفضل معینی', isAdmin: true },
      token: 'valid-token',
      isAuthenticated: true,
      isLoading: false,
      error: null,
    });

    render(
      <AppShell>
        <div>ناحیه محتوا</div>
      </AppShell>
    );

    expect(screen.getByText('ابوالفضل معینی')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /افزودن سریع/i }));
    expect(screen.getByRole('menuitem', { name: /افزودن معامله/i })).toBeInTheDocument();

    // Logout lives in the profile menu in the modern shell — open it first.
    fireEvent.click(screen.getByRole('button', { name: /ابوالفضل معینی/i }));
    const logoutBtn = screen.getByRole('button', { name: /خروج از حساب|خروج/i });
    expect(logoutBtn).toBeInTheDocument();

    fireEvent.click(logoutBtn);
    expect(logoutSpy).toHaveBeenCalledTimes(1);
  });

  it('offers a global quick-add menu for the supported record types', () => {
    vi.spyOn(authStore, 'getState').mockReturnValue({
      user: { id: '1', userName: 'admin', name: 'مدیر سیستم', isAdmin: true },
      token: 'valid-token', isAuthenticated: true, isLoading: false, error: null,
    });
    const onNavigate = vi.fn();
    const onNewDeal = vi.fn();
    const onNewContact = vi.fn();
    const onNewAccount = vi.fn();
    const onNewCareCard = vi.fn();
    render(<AppShell onNavigate={onNavigate} onNewDeal={onNewDeal} onNewContact={onNewContact} onNewAccount={onNewAccount} onNewCareCard={onNewCareCard} />);

    fireEvent.click(screen.getByRole('button', { name: /افزودن سریع/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /افزودن شخص/i }));
    expect(onNewContact).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /افزودن سریع/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /افزودن شرکت/i }));
    expect(onNewAccount).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /افزودن سریع/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /افزودن معامله/i }));
    expect(onNewDeal).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /افزودن سریع/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /افزودن کارت/i }));
    expect(onNewCareCard).toHaveBeenCalledTimes(1);
  });
});
