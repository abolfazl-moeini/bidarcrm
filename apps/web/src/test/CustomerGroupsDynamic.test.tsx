import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { ContactsTable } from '../features/contacts/components/ContactsTable';
import { ContactsPage } from '../pages/ContactsPage';
import { apiClient } from '../lib/api-client';
import { authStore } from '../features/auth/authStore';
import { Contact } from '../types/espocrm';

function renderWithClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

describe('Dynamic customer groups (§21)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  const mockContacts: Contact[] = [
    { id: 'contact-1', name: 'سارا معماری', phoneNumber: '09120000001', customerGroups: ['رشته تحصیلی', 'معماری'] },
  ];

  it('renders a color bar for a dynamic group with a configured color', () => {
    render(
      <ContactsTable
        contacts={mockContacts}
        groupColors={{ 'رشته تحصیلی': '#7c3aed' }}
      />
    );
    expect(screen.getByLabelText('رنگ رشته تحصیلی')).toBeInTheDocument();
  });

  it('offers dynamic groups in the bulk group selector', () => {
    render(
      <ContactsTable
        contacts={mockContacts}
        onBulkGroupUpdate={vi.fn()}
        extraGroups={[{ value: 'رشته تحصیلی', label: 'رشته تحصیلی', color: '#7c3aed' }]}
      />
    );
    fireEvent.click(screen.getByLabelText('انتخاب سارا معماری'));
    const select = screen.getByLabelText('گروه جدید برای انتخاب‌شده‌ها');
    expect(select).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'رشته تحصیلی' })).toBeInTheDocument();
  });

  it('shows server-defined groups as filter chips on the contacts page', async () => {
    vi.spyOn(authStore, 'getState').mockReturnValue({
      user: { id: 'admin', userName: 'admin', name: 'Admin', isAdmin: true },
      token: 'token', isAuthenticated: true, isLoading: false, error: null,
    } as never);
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.includes('BidarCustomerGroup')) {
        return { list: [{ id: 'group-1', name: 'رشته تحصیلی', color: '#7c3aed', isActive: true }] };
      }
      return { list: [] };
    });
    renderWithClient(<ContactsPage />);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /رشته تحصیلی/ })).toBeInTheDocument();
    });
  });
});
