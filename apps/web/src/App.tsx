/**
 * BidarCRM - Root Application Entry Component
 *
 * Implements real URL routing synchronized with browser history (popstate, pushState),
 * supporting base path prefixes (/ and /app), modal triggers, global search, and clean SPA navigation.
 */

import React, { useState, useEffect, useCallback } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './lib/query-client';
import { UiModeProvider } from './lib/ui-mode';
import { ActionToastProvider } from './components/common/ActionToastProvider';
import { GuidedTourOverlay } from './components/common/GuidedTourOverlay';
import { useAuth } from './features/auth/hooks/useAuth';
import { LoginPage } from './pages/LoginPage';
import { AppShell } from './components/layout/AppShell';
import { DashboardPage } from './pages/DashboardPage';
import { KanbanPage } from './pages/KanbanPage';
import { DealDetailPage } from './pages/DealDetailPage';
import { ContactsPage } from './pages/ContactsPage';
import { AccountsPage } from './pages/AccountsPage';
import { ContactsAccountsDirectoryPage } from './pages/ContactsAccountsDirectoryPage';
import { ActivitiesPage } from './pages/ActivitiesPage';
import { LeadsPage } from './pages/LeadsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { PublicLeadCapturePage } from './pages/PublicLeadCapturePage';
import { PublicSurveyPage } from './pages/PublicSurveyPage';
import { PublicUserActivationPage } from './pages/PublicUserActivationPage';
import { PublicWebformPage } from './pages/PublicWebformPage';
import { EntityProfilePage } from './pages/EntityProfilePage';
import { CareCardsPage } from './pages/CareCardsPage';
import { NotesFeedPage } from './pages/NotesFeedPage';
import { DealCreateModal } from './features/kanban/components/DealCreateModal';
import { VoipCallToast } from './components/layout/VoipCallToast';
import { ContactQuickCreateModal } from './features/contacts/components/ContactQuickCreateModal';
import { AccountCreateModal } from './features/contacts/components/AccountCreateModal';
import { ReservationsPage } from './pages/ReservationsPage';
import { PublicReservationPage } from './pages/PublicReservationPage';

export function normalizePath(pathname: string): string {
  if (!pathname) return '/dashboard';
  // Strip /app or /app/ prefix
  let path = pathname.replace(/^\/app(\/|$)/, '/');
  if (!path.startsWith('/')) {
    path = '/' + path;
  }
  // Strip query string and hash for route matching
  const qIdx = path.indexOf('?');
  if (qIdx !== -1) {
    path = path.slice(0, qIdx);
  }
  const hIdx = path.indexOf('#');
  if (hIdx !== -1) {
    path = path.slice(0, hIdx);
  }
  // Strip trailing slash unless root
  if (path.length > 1 && path.endsWith('/')) {
    path = path.slice(0, -1);
  }
  return path || '/dashboard';
}

export function AppContent(): React.JSX.Element {
  const { isAuthenticated, checkAuth } = useAuth();
  const [isNewDealModalOpen, setIsNewDealModalOpen] = useState(false);
  const [quickCreate, setQuickCreate] = useState<'contact' | 'account' | null>(null);
  const [focusCareCardCreate, setFocusCareCardCreate] = useState(false);
  const [showTour, setShowTour] = useState(false);

  // First-run role tour (Plan 4): once per browser, dismissible, <45s.
  useEffect(() => {
    if (!isAuthenticated || typeof window === 'undefined') return;
    if (!window.localStorage.getItem('bidar_tour_seen')) setShowTour(true);
  }, [isAuthenticated]);

  const closeTour = useCallback(() => {
    setShowTour(false);
    if (typeof window !== 'undefined') window.localStorage.setItem('bidar_tour_seen', 'true');
  }, []);

  // Non-blocking session verification on mount
  useEffect(() => {
    if (isAuthenticated) {
      checkAuth().catch((err) => {
        console.warn('Session verification failed on mount:', err);
      });
    }
  }, []);

  // Initialize path from window.location if available
  const [currentPath, setCurrentPath] = useState<string>(() => {
    if (typeof window !== 'undefined' && window.location) {
      const normalized = normalizePath(window.location.pathname);
      return normalized === '/' ? '/dashboard' : normalized;
    }
    return '/dashboard';
  });

  // Navigate helper with history pushState and /app prefix awareness
  const navigate = useCallback((targetPath: string) => {
    if (typeof window === 'undefined') {
      setCurrentPath(normalizePath(targetPath));
      return;
    }

    const hasAppPrefix = window.location.pathname.startsWith('/app');
    const prefix = hasAppPrefix ? '/app' : '';
    const cleanTarget = targetPath.startsWith('/') ? targetPath : '/' + targetPath;
    const finalUrl = `${prefix}${cleanTarget}` || '/';

    window.history.pushState(null, '', finalUrl);
    setCurrentPath(normalizePath(targetPath));
  }, []);

  // Listen to browser popstate (Back / Forward)
  useEffect(() => {
    const handlePopState = () => {
      if (typeof window !== 'undefined') {
        const normalized = normalizePath(window.location.pathname);
        setCurrentPath(normalized === '/' ? '/dashboard' : normalized);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  if (currentPath === '/lead-capture') {
    return <PublicLeadCapturePage />;
  }
  const reservationMatch = currentPath.match(/^\/reserve\/([a-f\d]{64})$/i);
  if (reservationMatch) return <PublicReservationPage token={reservationMatch[1]!} contactToken={typeof window === 'undefined' ? undefined : new URLSearchParams(window.location.search).get('contact') || undefined} />;
  const surveyMatch = currentPath.match(/^\/survey\/([a-f\d]{64})$/i);
  if (surveyMatch) return <PublicSurveyPage token={surveyMatch[1]!} />;
  const userActivationMatch = currentPath.match(/^\/activate\/([a-z\d-]+)$/i);
  if (userActivationMatch) return <PublicUserActivationPage invitationId={userActivationMatch[1]!} />;
  const webformMatch = currentPath.match(/^\/webform\/([a-f\d]{64})$/i);
  if (webformMatch) return <PublicWebformPage token={webformMatch[1]!} />;

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  const renderContent = () => {
    if (currentPath === '/reservations') return <ReservationsPage />;
    const profileMatch = currentPath.match(/^\/(contacts|accounts)\/([^/]+)$/);
    if (profileMatch) {
      const entity = profileMatch[1] === 'accounts' ? 'Account' : 'Contact';
      return <EntityProfilePage entity={entity} recordId={decodeURIComponent(profileMatch[2])} onBack={() => navigate(entity === 'Account' ? '/accounts' : '/contacts')} onOpenContact={(id) => navigate(`/contacts/${encodeURIComponent(id)}`)} onCreateDeal={(id) => navigate(`/deals/${encodeURIComponent(id)}`)} />;
    }
    // Route matching table:
    // /deals/:id
    if (currentPath.startsWith('/deals/')) {
      const dealId = currentPath.replace('/deals/', '');
      return <DealDetailPage dealId={dealId} onBack={() => navigate('/kanban')} />;
    }

    // /deals or /kanban
    if (currentPath === '/kanban' || currentPath === '/deals') {
      return <KanbanPage onSelectDeal={(id) => navigate(`/deals/${id}`)} />;
    }

    // /contacts
    if (currentPath === '/contacts') {
      return <ContactsPage onSelectContact={(id) => navigate(`/contacts/${encodeURIComponent(id)}`)} />;
    }

    if (currentPath === '/directory') {
      return <ContactsAccountsDirectoryPage onSelectContact={(id) => navigate(`/contacts/${encodeURIComponent(id)}`)} onSelectAccount={(id) => navigate(`/accounts/${encodeURIComponent(id)}`)} />;
    }

    // /leads
    if (currentPath === '/leads') {
      return <LeadsPage onSelectDeal={(id) => navigate(`/deals/${id}`)} />;
    }

    if (currentPath === '/cards') return <CareCardsPage focusCreate={focusCareCardCreate} onFocusHandled={() => setFocusCareCardCreate(false)} />;
    if (currentPath === '/notes') return <NotesFeedPage />;

    // /accounts
    if (currentPath === '/accounts') {
      return <AccountsPage onSelectAccount={(id) => navigate(`/accounts/${encodeURIComponent(id)}`)} />;
    }

    // /activities or /calendar
    if (currentPath === '/activities' || currentPath === '/calendar') {
      return <ActivitiesPage />;
    }

    // /reports
    if (currentPath === '/reports') {
      return <ReportsPage />;
    }

    // /settings
    if (currentPath === '/settings') {
      return <SettingsPage />;
    }

    // Default: / or /dashboard
    return <DashboardPage onNavigate={navigate} />;
  };

  const handleSearch = (query: string) => {
    if (query && query.trim()) {
      navigate(`/contacts?search=${encodeURIComponent(query.trim())}`);
    }
  };

  return (
    <>
      <AppShell
        currentPath={currentPath}
        onNavigate={navigate}
        onNewDeal={() => setIsNewDealModalOpen(true)}
        onNewContact={() => setQuickCreate('contact')}
        onNewAccount={() => setQuickCreate('account')}
        onNewCareCard={() => { setFocusCareCardCreate(true); navigate('/cards'); }}
        onSearch={handleSearch}
        onShowTour={() => setShowTour(true)}
      >
        {renderContent()}
      </AppShell>

      <VoipCallToast />

      {showTour && (
        <GuidedTourOverlay
          steps={[
            { target: '[data-tour="dashboard"]', title: 'داشبورد', body: 'کارها و پیگیری‌های امروزت اینجاست.' },
            { target: '[data-tour="deals"]', title: 'کاریز معاملات', body: 'معامله‌ها را با کشیدن و رها کردن بین مراحل جابه‌جا کن.' },
            { target: '[data-tour="quick-add"]', title: 'افزودن سریع', body: 'از هر صفحه‌ای سریع سرنخ، مخاطب یا معامله جدید بساز.' },
            { target: '[data-tour="contacts"]', title: 'پرونده مشتری', body: 'یادداشت، تماس و پیش‌فاکتور هر مشتری یکجا اینجا ثبت می‌شود.' },
          ]}
          onDone={closeTour}
        />
      )}

      <DealCreateModal
        isOpen={isNewDealModalOpen}
        onClose={() => setIsNewDealModalOpen(false)}
        onSuccess={(created) => {
          setIsNewDealModalOpen(false);
          if (created?.id) {
            navigate(`/deals/${created.id}`);
          } else {
            navigate('/kanban');
          }
        }}
      />
      <ContactQuickCreateModal isOpen={quickCreate === 'contact'} onClose={() => setQuickCreate(null)} />
      <AccountCreateModal isOpen={quickCreate === 'account'} onClose={() => setQuickCreate(null)} />
    </>
  );
}

export default function App(): React.JSX.Element {
  return (
    <QueryClientProvider client={queryClient}>
      <UiModeProvider>
        <ActionToastProvider>
          <AppContent />
        </ActionToastProvider>
      </UiModeProvider>
    </QueryClientProvider>
  );
}
