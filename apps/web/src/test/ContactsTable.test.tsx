import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { ContactsTable } from '../features/contacts/components/ContactsTable';
import { ContactQuickCreateModal } from '../features/contacts/components/ContactQuickCreateModal';
import { ContactsPage } from '../pages/ContactsPage';
import { ContactsAccountsDirectoryPage } from '../pages/ContactsAccountsDirectoryPage';
import { apiClient } from '../lib/api-client';
import { togglePinItem } from '../lib/pinned';
import { authStore } from '../features/auth/authStore';
import { Contact } from '../types/espocrm';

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

describe('Contacts & Accounts Directory - ContactsTable & QuickCreateModal', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  const mockContacts: Contact[] = [
    {
      id: 'contact-1',
      name: 'علی حسینی',
      firstName: 'علی',
      lastName: 'حسینی',
      accountName: 'شرکت پتروشیمی رازی',
      phoneNumber: '09121112233',
      emailAddress: 'hosseini@razi.ir',
      createdAt: '2026-11-05T09:00:00.000Z',
    },
    {
      id: 'contact-2',
      name: 'سارا کاظمی',
      firstName: 'سارا',
      lastName: 'کاظمی',
      accountName: 'بانک آینده',
      phoneNumber: '09359998877',
      emailAddress: 'kazemi@ayandeh.ir',
      createdAt: '2026-11-12T14:30:00.000Z',
    },
  ];

  describe('ContactsTable Component', () => {
    it('renders with .bidar-contacts-table, shows rows, and contains active tel: and mailto: links', () => {
      render(
        <ContactsTable
          contacts={mockContacts}
          searchQuery=""
          onSearchChange={vi.fn()}
        />
      );

      const table = screen.getByRole('table');
      expect(table).toHaveClass('bidar-contacts-table');

      // Check contact names
      expect(screen.getByText('علی حسینی')).toBeInTheDocument();
      expect(screen.getByText('سارا کاظمی')).toBeInTheDocument();

      // Check companies
      expect(screen.getByText('شرکت پتروشیمی رازی')).toBeInTheDocument();
      expect(screen.getByText('بانک آینده')).toBeInTheDocument();

      // Check tel: and mailto: links
      const phoneLink = screen.getByRole('link', { name: /۰۹۱۲ ۱۱۱ ۲۲۳۳|09121112233/i });
      expect(phoneLink).toHaveAttribute('href', 'tel:09121112233');

      const emailLink = screen.getByRole('link', { name: /hosseini@razi.ir/i });
      expect(emailLink).toHaveAttribute('href', 'mailto:hosseini@razi.ir');
    });

    it('filters rows based on searchQuery by name, phone, or email', () => {
      const { rerender } = render(
        <ContactsTable
          contacts={mockContacts}
          searchQuery="کاظمی"
          onSearchChange={vi.fn()}
        />
      );

      expect(screen.getByText('سارا کاظمی')).toBeInTheDocument();
      expect(screen.queryByText('علی حسینی')).not.toBeInTheDocument();

      // Search by phone
      rerender(
        <ContactsTable
          contacts={mockContacts}
          searchQuery="0912111"
          onSearchChange={vi.fn()}
        />
      );
      expect(screen.getByText('علی حسینی')).toBeInTheDocument();
      expect(screen.queryByText('سارا کاظمی')).not.toBeInTheDocument();
    });

    it('selects contacts and offers a bulk action for selected rows', () => {
      const onBulkDelete = vi.fn();
      render(<ContactsTable contacts={mockContacts} onBulkDelete={onBulkDelete} />);
      fireEvent.click(screen.getByRole('checkbox', { name: 'انتخاب علی حسینی' }));
      fireEvent.click(screen.getByRole('button', { name: 'حذف انتخاب‌شده‌ها' }));
      expect(onBulkDelete).toHaveBeenCalledWith(['contact-1']);
    });

    it('passes selected contact ids to bulk SMS action', () => {
      const onBulkSms = vi.fn();
      render(<ContactsTable contacts={mockContacts} onBulkSms={onBulkSms} />);
      fireEvent.click(screen.getByRole('checkbox', { name: 'انتخاب علی حسینی' }));
      fireEvent.click(screen.getByRole('button', { name: 'پیامک به انتخاب‌شده‌ها' }));
      expect(onBulkSms).toHaveBeenCalledWith(['contact-1']);
    });

    it('offers bulk export when a selected-record export handler is provided', () => {
      render(<ContactsTable contacts={mockContacts} onBulkExport={vi.fn()} />);
      fireEvent.click(screen.getByRole('checkbox', { name: 'انتخاب علی حسینی' }));
      expect(screen.getByRole('button', { name: 'خروجی موارد انتخاب‌شده' })).toBeInTheDocument();
    });

    it('includes related activity and note exports when requested', () => {
      const exportRecords = vi.fn();
      render(<ContactsTable contacts={mockContacts} onBulkExport={exportRecords} />);
      fireEvent.click(screen.getByRole('checkbox', { name: 'انتخاب علی حسینی' }));
      fireEvent.click(screen.getByRole('checkbox', { name: 'افزودن فعالیت‌ها و یادداشت‌ها به خروجی' }));
      fireEvent.click(screen.getByRole('button', { name: 'خروجی موارد انتخاب‌شده' }));
      expect(exportRecords).toHaveBeenCalledWith(['contact-1'], true);
    });

    it('offers a merge action only after selecting at least two contacts', () => {
      const merge = vi.fn();
      render(<ContactsTable contacts={mockContacts} onBulkMerge={merge} />);
      fireEvent.click(screen.getByRole('checkbox', { name: 'انتخاب علی حسینی' }));
      const mergeButton = screen.getByRole('button', { name: 'ادغام ۱ مورد انتخابی' });
      expect(mergeButton).toBeDisabled();
      fireEvent.click(screen.getByRole('checkbox', { name: 'انتخاب سارا کاظمی' }));
      fireEvent.click(screen.getByRole('button', { name: 'ادغام ۲ مورد انتخابی' }));
      expect(merge).toHaveBeenCalledWith(['contact-1', 'contact-2']);
    });

    it('applies a customer group to selected contacts', () => {
      const onBulkGroupUpdate = vi.fn();
      render(<ContactsTable contacts={mockContacts} onBulkGroupUpdate={onBulkGroupUpdate} />);
      fireEvent.click(screen.getByRole('checkbox', { name: 'انتخاب علی حسینی' }));
      fireEvent.change(screen.getByLabelText('گروه جدید برای انتخاب‌شده‌ها'), { target: { value: 'VIP' } });
      fireEvent.click(screen.getByRole('button', { name: 'اعمال گروه' }));
      expect(onBulkGroupUpdate).toHaveBeenCalledWith(['contact-1'], 'VIP');
    });

    it('pins a contact without opening its profile row', () => {
      localStorage.clear();
      const onSelectContact = vi.fn();
      render(<ContactsTable contacts={mockContacts} onSelectContact={onSelectContact} />);
      fireEvent.click(screen.getByRole('button', { name: 'سنجاق کردن علی حسینی' }));
      expect(JSON.parse(localStorage.getItem('bidar_pinned_items') || '[]')).toEqual(expect.arrayContaining([
        expect.objectContaining({ id: mockContacts[0].id, type: 'contact', title: 'علی حسینی', url: `/contacts/${mockContacts[0].id}` }),
      ]));
      expect(onSelectContact).not.toHaveBeenCalled();
      expect(screen.getByRole('button', { name: 'برداشتن سنجاق علی حسینی' })).toBeInTheDocument();
    });

    it('filters the contact list by the selected Persian initial', () => {
      render(<ContactsTable contacts={mockContacts} />);
      fireEvent.click(screen.getByRole('button', { name: 'س' }));
      expect(screen.getByText('سارا کاظمی')).toBeInTheDocument();
      expect(screen.queryByText('علی حسینی')).not.toBeInTheDocument();
    });

    it('marks records created today according to the Tehran date', () => {
      render(<ContactsTable contacts={[{ id: 'today-contact', name: 'شخص تازه', createdAt: new Date().toISOString() }]} />);
      expect(screen.getByText('امروز')).toBeInTheDocument();
    });
  });

  describe('ContactQuickCreateModal Component', () => {
    it('validates required fields and shows error when submitting empty form', () => {
      const onSubmit = vi.fn();
      render(
        <ContactQuickCreateModal
          isOpen={true}
          onClose={vi.fn()}
          onSuccess={onSubmit}
        />
      );

      const submitBtn = screen.getByRole('button', { name: /ذخیره مخاطب|ثبت مخاطب/i });
      fireEvent.click(submitBtn);

      expect(screen.getByText(/نام خانوادگی یا شماره تماس الزامی است|لطفاً فیلدهای الزامی را تکمیل کنید/i)).toBeInTheDocument();
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it('calls POST /api/v1/Contact on valid submit and triggers onSuccess callback', async () => {
      const onSuccess = vi.fn();
      const onClose = vi.fn();

      const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
        id: 'contact-3',
        name: 'رضا محمدی',
        firstName: 'رضا',
        lastName: 'محمدی',
        phoneNumber: '09123334455',
        emailAddress: 'mohammadi@test.com',
        accountName: 'توسعه نرم‌افزار فردا',
      });

      render(
        <ContactQuickCreateModal
          isOpen={true}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      );

      fireEvent.change(screen.getByPlaceholderText(/نام کوچک/i), { target: { value: 'رضا' } });
      fireEvent.change(screen.getByPlaceholderText(/نام خانوادگی/i), { target: { value: 'محمدی' } });
      fireEvent.change(screen.getByPlaceholderText(/شماره تماس|موبایل/i), { target: { value: '09123334455' } });
      fireEvent.change(screen.getByPlaceholderText(/ایمیل/i), { target: { value: 'mohammadi@test.com' } });
      fireEvent.change(screen.getByPlaceholderText(/نام شرکت|سازمان/i), { target: { value: 'توسعه نرم‌افزار فردا' } });

      const submitBtn = screen.getByRole('button', { name: /ذخیره مخاطب|ثبت مخاطب/i });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(postSpy).toHaveBeenCalledWith('/Contact', expect.objectContaining({
          firstName: 'رضا',
          lastName: 'محمدی',
          phoneNumber: '09123334455',
          emailAddress: 'mohammadi@test.com',
        }));
        const callPayload = postSpy.mock.calls[0]![1] as Record<string, unknown>;
        expect(callPayload.name).toBeUndefined();
        expect(callPayload.accountName).toBe('توسعه نرم‌افزار فردا');
      });

      expect(onSuccess).toHaveBeenCalled();
    });
  });

  describe('ContactsPage Integration', () => {
    it('exposes selected-contact bulk actions from the unified directory', async () => {
      vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.includes('Contact')
        ? { list: mockContacts, total: 2 } : { list: [] });
      renderWithClient(<ContactsAccountsDirectoryPage />);
      await screen.findByText('علی حسینی');
      fireEvent.click(screen.getByRole('checkbox', { name: 'انتخاب علی حسینی' }));
      expect(screen.getByRole('button', { name: 'پیامک به انتخاب‌شده‌ها' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'حذف انتخاب‌شده‌ها' })).toBeInTheDocument();
    });
    it('fetches contacts, displays count, and allows opening quick create modal', async () => {
      vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.includes('BidarCustomerGroup')
        ? { list: [] }
        : {
          list: mockContacts,
          total: 2,
        });

      renderWithClient(<ContactsPage />);

      await waitFor(() => {
        expect(screen.getByText('علی حسینی')).toBeInTheDocument();
        expect(screen.getByText('سارا کاظمی')).toBeInTheDocument();
      });

      // Check header count badge
      expect(screen.getByText(/۲ مخاطب/)).toBeInTheDocument();

      // Click Add Contact button to open modal
      const addBtn = screen.getByRole('button', { name: /مخاطب جدید/i });
      fireEvent.click(addBtn);

      // Verify modal is open
      expect(screen.getByText(/ثبت سریع مخاطب جدید/i)).toBeInTheDocument();
    });

    it('filters the directory with the Persian alphabet bar', async () => {
      vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.includes('BidarCustomerGroup')
        ? { list: [] }
        : { list: mockContacts, total: 2 });
      renderWithClient(<ContactsPage />);
      await screen.findByText('سارا کاظمی');
      fireEvent.click(screen.getByRole('button', { name: 'ع' }));
      expect(screen.getByText('علی حسینی')).toBeInTheDocument();
      expect(screen.queryByText('سارا کاظمی')).not.toBeInTheDocument();
    });

    it('filters the contact list down to locally pinned records and restores all records', () => {
      localStorage.removeItem('bidar_pinned_items');
      togglePinItem({ id: 'contact-1', type: 'contact', title: 'علی حسینی', url: '/contacts/contact-1' });
      render(<ContactsTable contacts={mockContacts} />);
      fireEvent.click(screen.getByRole('button', { name: 'پین‌ها' }));
      expect(screen.getByText('علی حسینی')).toBeInTheDocument();
      expect(screen.queryByText('سارا کاظمی')).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'حذف فیلتر' }));
      expect(screen.getByText('سارا کاظمی')).toBeInTheDocument();
    });

    it('switches to contact cards and shows the first customer group as a color-coded edge', () => {
      render(<ContactsTable contacts={[{ ...mockContacts[0], customerGroups: ['VIP'] }]} />);
      fireEvent.click(screen.getByRole('button', { name: 'نمای کارتی' }));
      const cards = screen.getByLabelText('کارت‌های مخاطبان');
      expect(cards).toBeInTheDocument();
      expect(cards.querySelector('article')).toHaveClass('border-amber-500');
    });

    it('confirms selected contact deletion and calls the ACL-protected record endpoint', async () => {
      vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.includes('BidarCustomerGroup')
        ? { list: [] }
        : { list: mockContacts, total: 2 });
      const remove = vi.spyOn(apiClient, 'delete').mockResolvedValue({});
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      renderWithClient(<ContactsPage />);
      await screen.findByText('علی حسینی');
      fireEvent.click(screen.getByRole('checkbox', { name: 'انتخاب علی حسینی' }));
      fireEvent.click(screen.getByRole('button', { name: 'حذف انتخاب‌شده‌ها' }));
      await waitFor(() => expect(remove).toHaveBeenCalledWith('/Contact/contact-1'));
    });

    it('adds a customer group to selected contacts without removing their existing groups', async () => {
      vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.includes('BidarCustomerGroup')
        ? { list: [] }
        : { list: [{ ...mockContacts[0], customerGroups: ['Loyal'] }], total: 1 });
      const put = vi.spyOn(apiClient, 'put').mockResolvedValue({});
      renderWithClient(<ContactsPage />);
      await screen.findByText('علی حسینی');
      fireEvent.click(screen.getByRole('checkbox', { name: 'انتخاب علی حسینی' }));
      fireEvent.change(screen.getByLabelText('گروه جدید برای انتخاب‌شده‌ها'), { target: { value: 'VIP' } });
      fireEvent.click(screen.getByRole('button', { name: 'اعمال گروه' }));
      await waitFor(() => expect(put).toHaveBeenCalledWith('/Contact/contact-1', { customerGroups: ['Loyal', 'VIP'] }));
    });

    it('switches between contacts assigned to the current user and all ACL-visible contacts', async () => {
      vi.spyOn(authStore, 'getState').mockReturnValue({ user: { id: 'rep-1', userName: 'rep', name: 'کارشناس', isAdmin: false }, token: 'token', isAuthenticated: true, isLoading: false, error: null });
      vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.includes('BidarCustomerGroup')
        ? { list: [] }
        : {
          list: [
            { ...mockContacts[0], assignedUserId: 'rep-1' },
            { ...mockContacts[1], assignedUserId: 'rep-2' },
          ], total: 2,
        });
      renderWithClient(<ContactsPage />);
      await screen.findByText('سارا کاظمی');
      fireEvent.click(screen.getByRole('button', { name: 'اشخاص من' }));
      expect(screen.getByText('علی حسینی')).toBeInTheDocument();
      expect(screen.queryByText('سارا کاظمی')).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'همه اشخاص' }));
      expect(screen.getByText('سارا کاظمی')).toBeInTheDocument();
    });

    it('changes owner for selected contacts through the record API', async () => {
      const put = vi.spyOn(apiClient, 'put').mockResolvedValue({});
      vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.includes('BidarCustomerGroup')
        ? { list: [] }
        : url.startsWith('/User?')
        ? { list: [{ id: 'rep-2', name: 'سارا احمدی' }] }
        : { list: mockContacts, total: 2 });
      renderWithClient(<ContactsPage />);
      await screen.findByText('سارا کاظمی');
      fireEvent.click(screen.getByRole('checkbox', { name: 'انتخاب علی حسینی' }));
      fireEvent.change(await screen.findByLabelText('مسئول جدید برای انتخاب‌شده‌ها'), { target: { value: 'rep-2' } });
      fireEvent.click(screen.getByRole('button', { name: 'تغییر مسئول' }));
      await waitFor(() => expect(put).toHaveBeenCalledWith('/Contact/contact-1', { assignedUserId: 'rep-2' }));
    });

    it('adds a team to selected contacts while preserving existing team access', async () => {
      const put = vi.spyOn(apiClient, 'put').mockResolvedValue({});
      vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.includes('BidarCustomerGroup')
        ? { list: [] }
        : url.startsWith('/Team?')
        ? { list: [{ id: 'team-new', name: 'تیم فروش' }] }
        : url.startsWith('/User?') ? { list: [] } : { list: [{ ...mockContacts[0], teamsIds: ['team-existing'] }], total: 1 });
      renderWithClient(<ContactsPage />);
      await screen.findByText('علی حسینی');
      fireEvent.click(screen.getByRole('checkbox', { name: 'انتخاب علی حسینی' }));
      fireEvent.change(await screen.findByLabelText('تیم دسترسی جدید برای انتخاب‌شده‌ها'), { target: { value: 'team-new' } });
      fireEvent.click(screen.getByRole('button', { name: 'اعمال امنیت' }));
      await waitFor(() => expect(put).toHaveBeenCalledWith('/Contact/contact-1', { teamsIds: ['team-existing', 'team-new'] }));
    });

    it('opens a bulk SMS confirmation listing the selected contact recipients', async () => {
      vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.includes('BidarCustomerGroup')
        ? { list: [] }
        : url.startsWith('/Contact?')
        ? { list: mockContacts, total: 2 } : { list: [] });
      renderWithClient(<ContactsPage />);
      await screen.findByText('سارا کاظمی');
      fireEvent.click(screen.getByRole('checkbox', { name: 'انتخاب علی حسینی' }));
      fireEvent.click(screen.getByRole('button', { name: 'پیامک به انتخاب‌شده‌ها' }));
      expect(await screen.findByText('۱ گیرندهٔ پیامک گروهی')).toBeInTheDocument();
      expect(screen.getAllByText(/علی حسینی/).length).toBeGreaterThan(0);
      expect(screen.getByRole('checkbox', { name: 'تأیید ارسال گروهی به ۱ مخاطب' })).toBeInTheDocument();
    });

    it('exports only the selected contacts from the bulk toolbar', async () => {
      vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.includes('BidarCustomerGroup')
        ? { list: [] }
        : url.startsWith('/User?')
        ? { list: [] } : { list: mockContacts, total: 2 });
      const getBlob = vi.spyOn(apiClient, 'getBlob').mockResolvedValue(new Blob(['csv']));
      Object.defineProperty(window.URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:contacts') });
      Object.defineProperty(window.URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
      renderWithClient(<ContactsPage />);
      await screen.findByText('سارا کاظمی');
      fireEvent.click(screen.getByRole('checkbox', { name: 'انتخاب علی حسینی' }));
      fireEvent.click(screen.getByRole('button', { name: 'خروجی موارد انتخاب‌شده' }));
      await waitFor(() => expect(getBlob).toHaveBeenCalledWith('/BidarExport/Contact?ids=contact-1'));
    });

    it('lets a user choose the surviving contact before sending the merge request', async () => {
      vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.includes('BidarCustomerGroup')
        ? { list: [] }
        : url.startsWith('/User?')
        ? { list: [] } : { list: mockContacts, total: 2 });
      const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ primaryId: 'contact-2', mergedIds: ['contact-1'] });
      renderWithClient(<ContactsPage />);
      await screen.findByText('سارا کاظمی');
      fireEvent.click(screen.getByRole('checkbox', { name: 'انتخاب علی حسینی' }));
      fireEvent.click(screen.getByRole('checkbox', { name: 'انتخاب سارا کاظمی' }));
      fireEvent.click(screen.getByRole('button', { name: 'ادغام ۲ مورد انتخابی' }));
      fireEvent.click(screen.getByRole('radio', { name: /سارا کاظمی/ }));
      fireEvent.click(screen.getByRole('button', { name: 'تأیید ادغام' }));
      await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarContacts/merge', { primaryId: 'contact-2', duplicateIds: ['contact-1'] }));
    });
  });
});
