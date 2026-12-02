import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { apiClient } from '../lib/api-client';
import { UserSecuritySettings } from '../features/settings/UserSecuritySettings';

describe('UserSecuritySettings', () => {
  it('creates an inactive user and assigns the selected operational role', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.startsWith('/Role?')
      ? { list: [{ id: 'role-1', name: 'کارشناس فروش' }] }
      : { list: [{ id: 'user-1', userName: 'sara', firstName: 'سارا', isActive: false }] });
    const post = vi.spyOn(apiClient, 'post').mockImplementation(async (url: string) => url === '/User' ? { id: 'user-new' } : {});
    render(<UserSecuritySettings />);
    fireEvent.change(screen.getByLabelText('نام کاربری جدید'), { target: { value: 'sohrab' } });
    fireEvent.change(screen.getByLabelText('نام جدید'), { target: { value: 'سهراب' } });
    fireEvent.change(screen.getByLabelText('ایمیل جدید'), { target: { value: 'sohrab@example.test' } });
    fireEvent.change(screen.getByLabelText('موبایل جدید'), { target: { value: '09123334455' } });
    fireEvent.change(await screen.findByLabelText('نقش کاربر جدید'), { target: { value: 'role-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'ارسال دعوتنامه و کد فعال‌سازی' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/User', expect.objectContaining({ userName: 'sohrab', firstName: 'سهراب', emailAddress: 'sohrab@example.test', phoneNumber: '09123334455', isActive: false })));
    expect(post).toHaveBeenCalledWith('/User/user-new/roles', { id: 'role-1' });
    expect(post).toHaveBeenCalledWith('/BidarUserInvitation', { userId: 'user-new', phoneNumber: '09123334455' });
    expect(await screen.findByText('فعال (0)')).toBeInTheDocument();
  });

  it('validates required user identity before sending an invitation', () => {
    render(<UserSecuritySettings />);
    fireEvent.click(screen.getByRole('button', { name: 'ارسال دعوتنامه و کد فعال‌سازی' }));
    expect(screen.getByText('نام کاربری، نام، ایمیل و شماره موبایل الزامی هستند.')).toBeInTheDocument();
  });

  it('creates a nested visibility team', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.startsWith('/Team?')
      ? { list: [{ id: 'team-parent', name: 'مدیریت فروش' }] }
      : { list: [] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'team-child' });
    render(<UserSecuritySettings />);
    fireEvent.click(screen.getByRole('tab', { name: 'گروه‌های مشاهده' }));
    fireEvent.change(screen.getByLabelText('نام گروه جدید'), { target: { value: 'تیم فروش تلفنی' } });
    fireEvent.change(await screen.findByLabelText('گروه والد'), { target: { value: 'team-parent' } });
    fireEvent.click(screen.getByRole('button', { name: 'ساخت گروه مشاهده' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/Team', { name: 'تیم فروش تلفنی', parentId: 'team-parent' }));
  });

  it('adds selected users to a visibility team', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.startsWith('/Team?')
      ? { list: [{ id: 'team-1', name: 'گروه فروش' }] }
      : url.startsWith('/User?') ? { list: [{ id: 'user-1', userName: 'sara', name: 'سارا' }] } : { list: [] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({});
    render(<UserSecuritySettings />);
    fireEvent.click(screen.getByRole('tab', { name: 'گروه‌های مشاهده' }));
    fireEvent.change(await screen.findByLabelText('گروه اعضا'), { target: { value: 'team-1' } });
    fireEvent.change(screen.getByLabelText('کاربران گروه'), { target: { value: ['user-1'] } });
    fireEvent.click(screen.getByRole('button', { name: 'افزودن اعضا' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/Team/team-1/users', { id: 'user-1' }));
  });

  it('saves operational role permissions using EspoCRM role ACL fields', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.startsWith('/Role?')
      ? { list: [{ id: 'role-1', name: 'کارشناس فروش' }] } : { list: [] });
    const put = vi.spyOn(apiClient, 'put').mockResolvedValue({});
    render(<UserSecuritySettings />);
    fireEvent.click(screen.getByRole('tab', { name: 'نقش‌های عملیاتی' }));
    await screen.findByRole('option', { name: 'کارشناس فروش' });
    fireEvent.click(await screen.findByLabelText('اجازه اکسپورت'));
    fireEvent.click(screen.getByLabelText('اجازه ویرایش معامله'));
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره دسترسی نقش' }));
    await waitFor(() => expect(put).toHaveBeenCalled());
    expect(put).toHaveBeenCalledWith('/Role/role-1', expect.objectContaining({
      exportPermission: 'yes',
      data: expect.objectContaining({ Opportunity: expect.objectContaining({ edit: 'all' }) }),
      fieldData: expect.objectContaining({ Opportunity: expect.objectContaining({ amount: 'yes' }) }),
    }));
  });

  it('saves own or team visibility defaults for contacts, accounts, and deals', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.startsWith('/Role?')
      ? { list: [{ id: 'role-1', name: 'کارشناس فروش', data: {} }] } : { list: [] });
    const put = vi.spyOn(apiClient, 'put').mockResolvedValue({});
    render(<UserSecuritySettings />);
    fireEvent.click(screen.getByRole('tab', { name: 'نقش‌های عملیاتی' }));
    fireEvent.change(await screen.findByLabelText('مشاهده اشخاص'), { target: { value: 'team' } });
    fireEvent.change(screen.getByLabelText('مشاهده شرکت‌ها'), { target: { value: 'own' } });
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره دسترسی نقش' }));
    await waitFor(() => expect(put).toHaveBeenCalledWith('/Role/role-1', expect.objectContaining({
      data: expect.objectContaining({ Contact: { read: 'team' }, Account: { read: 'own' }, Opportunity: { edit: 'no', read: 'own' } }),
    })));
  });

  it('saves import, mass update, and activity management in the native role ACL', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => url.startsWith('/Role?')
      ? { list: [{ id: 'role-1', name: 'کارشناس فروش' }] } : { list: [] });
    const put = vi.spyOn(apiClient, 'put').mockResolvedValue({});
    render(<UserSecuritySettings />);
    fireEvent.click(screen.getByRole('tab', { name: 'نقش‌های عملیاتی' }));
    await screen.findByRole('option', { name: 'کارشناس فروش' });
    fireEvent.click(screen.getByLabelText('اجازه ایمپورت'));
    fireEvent.click(screen.getByLabelText('اجازه عملیات گروهی'));
    fireEvent.click(screen.getByLabelText('مدیریت فعالیت‌ها'));
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره دسترسی نقش' }));
    await waitFor(() => expect(put).toHaveBeenCalledWith('/Role/role-1', expect.objectContaining({
      massUpdatePermission: 'yes',
      data: expect.objectContaining({ Import: true, Task: expect.objectContaining({ edit: 'all' }) }),
    })));
  });
});
