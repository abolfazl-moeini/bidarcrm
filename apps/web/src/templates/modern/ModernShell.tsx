/**
 * BidarCRM - Modern Workspace Shell Template
 *
 * A genuinely separate, decoupled workspace layout:
 * - Calm, airy light/dark adaptive chrome (no heavy black Didar topbar)
 * - Full grouped RTL navigation sidebar with primary Quick-Create CTA
 * - Minimal translucent top strip with page breadcrumb & Command Palette (⌘K)
 * - Clean keyboard-first command launcher for instant navigation & actions
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Menu,
  X,
  Search,
  Plus,
  Sun,
  Moon,
  HelpCircle,
  Command,
  LayoutGrid,
  LogOut,
  Shield,
  Briefcase,
  UserPlus,
  Building2,
  ClipboardList,
  ChevronLeft,
} from 'lucide-react';
import { NAV_ITEMS } from '../../components/layout/Sidebar';
import { HeaderDropdown } from '../../components/common/HeaderDropdown';
import { ModalPortal } from '../../components/common/ModalPortal';
import { useAuth } from '../../features/auth/hooks/useAuth';
import { useUiMode } from '../../lib/ui-mode';
import { brandNameFa } from '../../lib/brand';
import { applyTheme, getInitialTheme, ThemeMode } from '../../lib/theme';
import { ShellTemplateProps } from '../types';

const MODERN_GROUPS: Array<{ id: string; testId: string; title: string; items: string[] }> = [
  { id: 'daily', testId: 'sidebar-group-daily', title: 'کار روزانه', items: ['dashboard', 'kanban', 'activities', 'leads'] },
  { id: 'customers', testId: 'sidebar-group-customers', title: 'مشتریان و پیگیری', items: ['contacts', 'accounts', 'cards', 'notes'] },
  { id: 'insight', testId: 'sidebar-group-insight', title: 'نوبت‌دهی و تحلیل', items: ['reservations', 'reports'] },
  { id: 'settings', testId: 'sidebar-group-settings', title: 'تنظیمات', items: ['settings'] },
];

const TOUR_TARGETS: Record<string, string> = {
  dashboard: 'dashboard',
  kanban: 'deals',
  leads: 'leads',
  activities: 'activities',
  contacts: 'contacts',
  reservations: 'reservations',
};

export const ModernShell: React.FC<ShellTemplateProps> = ({
  children,
  currentPath = '/dashboard',
  onNavigate,
  onNewDeal,
  onNewContact,
  onNewAccount,
  onNewCareCard,
  onShowTour,
  className = '',
}) => {
  const { user, logout } = useAuth();
  const { setMode } = useUiMode();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');

  const quickAddTriggerRef = useRef<HTMLButtonElement>(null);
  const profileTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const initial = getInitialTheme();
    setTheme(initial);
    applyTheme(initial);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleTheme = () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    applyTheme(next);
  };

  const activeNav = useMemo(() => {
    return (
      NAV_ITEMS.find(
        (item) =>
          currentPath === item.href ||
          (item.href === '/kanban' && (currentPath === '/deals' || currentPath.startsWith('/deals/'))) ||
          (item.href === '/activities' && currentPath === '/calendar'),
      ) || NAV_ITEMS[0]!
    );
  }, [currentPath]);

  const commandActions = useMemo(() => {
    const navActions = NAV_ITEMS.map((item) => ({
      id: `nav-${item.id}`,
      label: `رفتن به ${item.label}`,
      group: 'صفحات',
      run: () => onNavigate?.(item.href),
    }));
    const quickActions = [
      { id: 'act-deal', label: 'ثبت معامله جدید', group: 'اقدامات سریع', run: () => onNewDeal?.() },
      { id: 'act-contact', label: 'ثبت مخاطب جدید', group: 'اقدامات سریع', run: () => onNewContact?.() },
      { id: 'act-account', label: 'ثبت شرکت جدید', group: 'اقدامات سریع', run: () => onNewAccount?.() },
      { id: 'act-card', label: 'ثبت کارت پیگیری جدید', group: 'اقدامات سریع', run: () => onNewCareCard?.() },
      { id: 'act-theme', label: theme === 'dark' ? 'تغییر به تم روشن' : 'تغییر به تم تاریک', group: 'تنظیمات ظاهر', run: toggleTheme },
      { id: 'act-classic', label: 'تغییر قالب به نمای کلاسیک (دیدار)', group: 'تنظیمات ظاهر', run: () => setMode('classic') },
    ];
    const all = [...quickActions, ...navActions];
    const q = commandQuery.trim();
    if (!q) return all;
    return all.filter((a) => a.label.includes(q));
  }, [commandQuery, onNavigate, onNewDeal, onNewContact, onNewAccount, onNewCareCard, theme, setMode]);

  const handleNavClick = (e: React.MouseEvent, href: string) => {
    if (onNavigate) {
      e.preventDefault();
      onNavigate(href);
    }
    setMobileOpen(false);
  };

  const displayName = user?.name || user?.userName || 'کاربر بیدار';
  const initials = displayName.substring(0, 2);

  return (
    <div
      data-template="modern"
      className={`bidar-app-shell flex h-screen w-screen overflow-hidden bg-[#F7F8FA] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 font-sans antialiased selection:bg-emerald-500 selection:text-white ${className}`}
      dir="rtl"
      lang="fa"
    >
      {/* Mobile Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs z-40 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Calm Full-Height Modern Sidebar */}
      <aside
        aria-label="سایدبار ناوبری"
        className={`fixed lg:static inset-y-0 right-0 z-50 w-60 flex flex-col justify-between bg-white dark:bg-[#111622] border-l border-slate-200/80 dark:border-slate-800/80 transition-transform duration-200 ${
          mobileOpen ? 'translate-x-0 shadow-2xl' : 'translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Brand Header */}
          <div className="h-14 px-4 flex items-center justify-between border-b border-slate-100 dark:border-slate-800/70 shrink-0">
            <div data-testid="workspace-title" className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
              <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold text-sm shadow-sm">
                ب
              </div>
              <div className="flex items-center gap-1.5 whitespace-nowrap shrink-0">
                <span className="text-sm font-bold text-slate-900 dark:text-white whitespace-nowrap shrink-0">
                  {brandNameFa} CRM
                </span>
                <span className="text-[10px] font-medium bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 rounded-md whitespace-nowrap shrink-0">
                  کاریز فعال
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 lg:hidden cursor-pointer"
              aria-label="بستن منو"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Primary Quick-Create Button inside Sidebar */}
          <div className="px-3 pt-3 pb-2 relative">
            <button
              ref={quickAddTriggerRef}
              type="button"
              data-tour="quick-add"
              aria-expanded={quickAddOpen}
              aria-haspopup="menu"
              aria-label="افزودن سریع"
              onClick={() => setQuickAddOpen((o) => !o)}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>افزودن</span>
            </button>
            <HeaderDropdown
              open={quickAddOpen}
              onClose={() => setQuickAddOpen(false)}
              triggerRef={quickAddTriggerRef}
              label="منوی افزودن سریع"
              className="right-3 left-3 mt-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl py-1.5 text-xs text-slate-800 dark:text-slate-100"
            >
              <button
                type="button"
                role="menuitem"
                aria-label="افزودن معامله"
                onClick={() => { setQuickAddOpen(false); onNewDeal?.(); }}
                className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800 text-right cursor-pointer"
              >
                <Briefcase className="w-3.5 h-3.5 text-emerald-600" />
                <span>معامله جدید</span>
              </button>
              <button
                type="button"
                role="menuitem"
                aria-label="افزودن شخص"
                onClick={() => { setQuickAddOpen(false); onNewContact?.(); }}
                className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800 text-right cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5 text-sky-600" />
                <span>مخاطب جدید</span>
              </button>
              <button
                type="button"
                role="menuitem"
                aria-label="افزودن شرکت"
                onClick={() => { setQuickAddOpen(false); onNewAccount?.(); }}
                className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800 text-right cursor-pointer"
              >
                <Building2 className="w-3.5 h-3.5 text-amber-600" />
                <span>شرکت جدید</span>
              </button>
              <button
                type="button"
                role="menuitem"
                aria-label="افزودن کارت"
                onClick={() => { setQuickAddOpen(false); onNewCareCard?.(); }}
                className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800 text-right cursor-pointer"
              >
                <ClipboardList className="w-3.5 h-3.5 text-indigo-600" />
                <span>کارت پیگیری جدید</span>
              </button>
            </HeaderDropdown>
          </div>

          {/* Grouped Navigation */}
          <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-4" aria-label="ناوبری اصلی">
            {MODERN_GROUPS.map((group) => (
              <section key={group.id} data-testid={group.testId} aria-label={group.title} className="space-y-0.5">
                <h3 className="px-2.5 pb-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                  {group.title}
                </h3>
                {group.items.map((id) => {
                  const item = NAV_ITEMS.find((n) => n.id === id)!;
                  const Icon = item.icon;
                  const isActive =
                    currentPath === item.href ||
                    (item.href === '/kanban' && (currentPath === '/deals' || currentPath.startsWith('/deals/'))) ||
                    (item.href === '/activities' && currentPath === '/calendar');

                  return (
                    <a
                      key={item.id}
                      href={item.href}
                      onClick={(e) => handleNavClick(e, item.href)}
                      data-tour={TOUR_TARGETS[item.id]}
                      className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer ${
                        isActive
                          ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300 font-semibold'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </a>
                  );
                })}
              </section>
            ))}
          </nav>
        </div>

        {/* Sidebar Footer: Admin + Template Switcher */}
        <div className="p-3 border-t border-slate-100 dark:border-slate-800/80 space-y-1.5">
          {user?.isAdmin && (
            <a
              href="/admin"
              target="_self"
              rel="noreferrer"
              className="flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-amber-700 dark:text-amber-400 bg-amber-50/70 dark:bg-amber-500/10 hover:bg-amber-100/70 dark:hover:bg-amber-500/20 transition"
            >
              <Shield className="w-4 h-4 shrink-0" />
              <span>تنظیمات سیستم</span>
            </a>
          )}
          <button
            type="button"
            onClick={() => setMode('classic')}
            className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-200 transition cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>بازگشت به نمای کلاسیک</span>
            </span>
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        {/* Light & Airy Translucent Top Strip */}
        <header className="h-14 px-4 sm:px-6 bg-white/85 dark:bg-[#111622]/85 backdrop-blur border-b border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between gap-3 shrink-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-lg lg:hidden cursor-pointer"
              aria-label="باز کردن منو"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
              {activeNav.label}
            </span>
          </div>

          {/* Command Palette Trigger */}
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            data-testid="header-search-wrap"
            className="hidden sm:flex items-center justify-between gap-4 min-w-0 w-72 md:w-80 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-900/70 text-xs text-slate-400 hover:border-emerald-500/50 transition cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Search className="w-3.5 h-3.5" />
              <span>جستجوی سریع یا اجرای دستور...</span>
            </span>
            <kbd className="inline-flex items-center gap-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 font-mono text-[10px] text-slate-500" dir="ltr">
              <Command className="w-2.5 h-2.5" />K
            </kbd>
          </button>

          {/* Compact Right/Left Controls */}
          <div className="flex items-center gap-1.5">
            {onShowTour && (
              <button
                type="button"
                onClick={onShowTour}
                aria-label="راهنمای صفحه"
                title="راهنمای صفحه"
                className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'تغییر به تم روشن' : 'تغییر به تم تاریک'}
              title={theme === 'dark' ? 'تم روشن' : 'تم تاریک'}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="relative">
              <button
                ref={profileTriggerRef}
                type="button"
                onClick={() => setProfileOpen((o) => !o)}
                className="flex items-center gap-2 pl-2 pr-1 py-1 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <div className="w-7 h-7 rounded-lg bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 font-bold text-xs flex items-center justify-center">
                  {initials}
                </div>
                <span className="hidden md:inline text-xs font-medium text-slate-700 dark:text-slate-200 max-w-[110px] truncate">
                  {displayName}
                </span>
              </button>

              <HeaderDropdown
                open={profileOpen}
                onClose={() => setProfileOpen(false)}
                triggerRef={profileTriggerRef}
                label="منوی کاربری"
                className="left-0 mt-2 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl p-2 space-y-1 text-xs text-slate-800 dark:text-slate-100"
              >
                <div className="px-2.5 py-2 border-b border-slate-100 dark:border-slate-800">
                  <div className="font-bold truncate">{displayName}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">نمای مدرن (بیدار)</div>
                </div>
                <div className="px-2.5 py-1.5 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">قالب نمایش</span>
                  <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-950">
                    <button
                      type="button"
                      onClick={() => setMode('modern')}
                      className="px-2 py-0.5 rounded-md text-[11px] bg-emerald-600 text-white font-semibold cursor-pointer"
                    >
                      مدرن
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        setMode('classic');
                      }}
                      className="px-2 py-0.5 rounded-md text-[11px] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      کلاسیک
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    logout();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>خروج از حساب</span>
                </button>
              </HeaderDropdown>
            </div>
          </div>
        </header>

        {/* Airy Content Canvas */}
        <main className="bidar-canvas flex-1 overflow-y-auto overflow-x-hidden px-4 py-5 sm:px-6 lg:px-8">
          <div className="max-w-[1440px] mx-auto">{children}</div>
        </main>
      </div>

      {/* Command Palette (⌘K) */}
      {commandOpen && (
        <ModalPortal onClose={() => setCommandOpen(false)} label="جستجوی سریع و فرمان‌ها">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100" dir="rtl">
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-100 dark:border-slate-800">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                autoFocus
                value={commandQuery}
                onChange={(e) => setCommandQuery(e.target.value)}
                placeholder="نام صفحه یا دستور را تایپ کنید..."
                className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setCommandOpen(false)}
                className="text-[11px] text-slate-400 hover:text-slate-600 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700"
              >
                ESC
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2 space-y-1">
              {commandActions.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => {
                    setCommandOpen(false);
                    setCommandQuery('');
                    act.run();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs hover:bg-emerald-50 dark:hover:bg-emerald-500/15 hover:text-emerald-800 dark:hover:text-emerald-300 transition text-right cursor-pointer"
                >
                  <span className="font-medium">{act.label}</span>
                  <span className="text-[10px] text-slate-400">{act.group}</span>
                </button>
              ))}
              {commandActions.length === 0 && (
                <div className="p-6 text-center text-xs text-slate-400">موردی یافت نشد.</div>
              )}
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};

export default ModernShell;
