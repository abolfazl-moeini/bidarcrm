import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ImportWizard } from '../features/settings/ImportWizard';
import { apiClient } from '../lib/api-client';

const startImport = () => fireEvent.click(screen.getByRole('button', { name: 'شروع ایمپورت' }));

describe('ImportWizard', () => {
  afterEach(() => vi.restoreAllMocks());
  it('previews a CSV, maps contact fields, validates rows, and submits through the protected import API', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ created: 1, merged: 0, ids: ['contact-1'] });
    render(<ImportWizard />);
    startImport();
    const file = new File(['نام,نام خانوادگی,شماره\nسارا,رضایی,۰۹۱۲۳۴۵۶۷۸۹'], 'contacts.csv', { type: 'text/csv' });
    fireEvent.change(screen.getByLabelText('انتخاب فایل اکسل یا CSV'), { target: { files: [file] } });
    expect(await screen.findByText(/۱ ردیف/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'ادامه به نگاشت' }));

    fireEvent.change(screen.getByLabelText('نام خانوادگی'), { target: { value: 'نام خانوادگی' } });
    fireEvent.change(screen.getByLabelText('شماره تلفن'), { target: { value: 'شماره' } });
    fireEvent.click(screen.getByRole('button', { name: 'بررسی ردیف‌ها' }));
    expect(await screen.findByText('سارا رضایی')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'شروع ایمپورت' }));

    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarImport', {
      entityType: 'Contact', duplicateStrategy: 'merge',
      rows: [{ firstName: 'سارا', lastName: 'رضایی', phoneNumber: '۰۹۱۲۳۴۵۶۷۸۹' }],
    }));
    expect(await screen.findByRole('status')).toHaveTextContent('۱ مورد ساخته شد');
  });

  it('rejects non-CSV files with an explicit message', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    render(<ImportWizard />);
    startImport();
    const file = new File(['binary'], 'contacts.xls');
    fireEvent.change(screen.getByLabelText('انتخاب فایل اکسل یا CSV'), { target: { files: [file] } });
    expect(await screen.findByRole('alert')).toHaveTextContent('فقط فایل CSV یا Excel با پسوند xlsx پذیرفته می‌شود');
  });

  it('loads XLSX sheets from the server and refreshes the preview when the sheet changes', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    const post = vi.spyOn(apiClient, 'post').mockImplementation(async (endpoint: string, body?: unknown) => {
      if (endpoint !== '/BidarImport/preview' || !(body instanceof FormData)) throw new Error('Unexpected request');
      const sheetIndex = Number(body.get('sheetIndex'));
      return {
        sheets: [{ name: 'مخاطبان', rowCount: 1 }, { name: 'شرکت‌ها', rowCount: 1 }],
        selectedSheetIndex: sheetIndex,
        rows: sheetIndex === 0 ? [['نام خانوادگی'], ['رضایی']] : [['نام شرکت'], ['شرکت نمونه']],
      };
    });
    render(<ImportWizard />);
    startImport();
    fireEvent.change(screen.getByLabelText('انتخاب فایل اکسل یا CSV'), { target: { files: [new File(['xlsx'], 'data.xlsx')] } });
    expect(await screen.findByText('رضایی')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('انتخاب شیت'), { target: { value: '1' } });
    expect(await screen.findByText('شرکت نمونه')).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(2);
    expect((post.mock.calls[1]?.[1] as FormData).get('sheetIndex')).toBe('1');
  });

  it('converts source values while mapping deal stages', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ created: 1, merged: 0, ids: ['deal-1'] });
    render(<ImportWizard />);
    startImport();
    const file = new File(['نام,مرحله,شماره تلفن\nفروش,پیش‌فاکتور,09123456789'], 'deals.csv', { type: 'text/csv' });
    fireEvent.change(screen.getByLabelText('انتخاب فایل اکسل یا CSV'), { target: { files: [file] } });
    expect(await screen.findByText('فروش')).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'ادامه به نگاشت' }));
    fireEvent.click(screen.getByLabelText('نوع داده Opportunity'));
    fireEvent.change(screen.getByLabelText('Contact · نام خانوادگی'), { target: { value: 'مرحله' } });
    fireEvent.change(screen.getByLabelText('Opportunity · نام معامله'), { target: { value: 'نام' } });
    fireEvent.change(screen.getByLabelText('Opportunity · مرحله'), { target: { value: 'مرحله' } });
    fireEvent.click(screen.getAllByText('تبدیل مقادیر این ستون').at(-1)!);
    fireEvent.change(screen.getByLabelText('تبدیل Opportunity · مرحله: پیش‌فاکتور'), { target: { value: 'Qualification' } });
    fireEvent.click(screen.getByRole('button', { name: 'بررسی ردیف‌ها' }));
    fireEvent.click(screen.getByRole('button', { name: 'شروع ایمپورت' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/BidarImport', expect.objectContaining({
      entityTypes: ['Contact', 'Opportunity'], rows: [{ Contact: { firstName: 'فروش', lastName: 'پیش‌فاکتور', phoneNumber: '09123456789' }, Opportunity: { name: 'فروش', stage: 'Qualification' } }],
    })));
  });

  it('maps multi-entity name columns to the matching company, deal, and activity fields', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    render(<ImportWizard />);
    startImport();
    const csv = 'نام خانوادگی,شماره تلفن,نام شرکت,نام معامله,موضوع فعالیت\nرضایی,09123456789,شرکت نمونه,معامله نمونه,تماس پیگیری';
    fireEvent.change(screen.getByLabelText('انتخاب فایل اکسل یا CSV'), { target: { files: [new File([csv], 'multi.csv', { type: 'text/csv' })] } });
    expect(await screen.findByText('رضایی')).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'ادامه به نگاشت' }));
    for (const entity of ['Account', 'Opportunity', 'Task']) fireEvent.click(screen.getByLabelText(`نوع داده ${entity}`));
    expect(screen.getByLabelText('Account · نام شرکت')).toHaveValue('نام شرکت');
    expect(screen.getByLabelText('Opportunity · نام معامله')).toHaveValue('نام معامله');
    expect(screen.getByLabelText('Task · موضوع فعالیت')).toHaveValue('موضوع فعالیت');
  });

  it('submits valid rows while retaining malformed rows in the detailed result', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    vi.spyOn(apiClient, 'post').mockResolvedValue({ created: 1, merged: 0, ids: ['contact-1'], logId: 'log-1', errors: [{ row: 2, message: 'شماره تلفن با قالب علمی معتبر نیست.' }] });
    render(<ImportWizard />);
    startImport();
    const file = new File(['نام خانوادگی,شماره تلفن\nرضایی,09123456789\nمرادی,9E+09'], 'contacts.csv', { type: 'text/csv' });
    fireEvent.change(screen.getByLabelText('انتخاب فایل اکسل یا CSV'), { target: { files: [file] } });
    expect(await screen.findByText('رضایی')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'ادامه به نگاشت' }));
    fireEvent.click(screen.getByRole('button', { name: 'بررسی ردیف‌ها' }));
    expect(screen.getByText(/ردیف‌های دارای خطای اولیه: ۱/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'شروع ایمپورت' }));
    expect(await screen.findByText(/۱ ردیف خطا داشت/)).toBeInTheDocument();
    fireEvent.click(screen.getByText('جزییات خطاها'));
    expect(screen.getByText(/ردیف ۲/)).toBeInTheDocument();
  });

  it('keeps import blocked with a red mapping warning until required contact fields are mapped', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ list: [] });
    render(<ImportWizard />);
    startImport();
    const file = new File(['نام,تلفن همراه\nسارا,09123456789'], 'partial.csv', { type: 'text/csv' });
    fireEvent.change(screen.getByLabelText('انتخاب فایل اکسل یا CSV'), { target: { files: [file] } });
    expect(await screen.findByText('سارا')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'ادامه به نگاشت' }));
    expect(screen.getByRole('alert')).toHaveTextContent('نام خانوادگی');
    expect(screen.getByRole('button', { name: 'بررسی ردیف‌ها' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('نام خانوادگی'), { target: { value: 'نام' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'بررسی ردیف‌ها' })).toBeEnabled();
  });
});
