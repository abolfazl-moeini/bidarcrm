import React, { useEffect, useState } from 'react';
import { apiClient } from '../../lib/api-client';

type Settings = { enabled: boolean; bulkApprovalEnabled: boolean; bulkApprovalThreshold: number };
type Approval = { id: string; name: string; message: string; recipientCount: number; createdAt?: string };

export const SmsBulkApprovalSettings: React.FC = () => {
  const [settings, setSettings] = useState<Settings>({ enabled: false, bulkApprovalEnabled: false, bulkApprovalThreshold: 10 });
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const load = async () => {
    const [config, queue] = await Promise.all([
      apiClient.get<Settings>('/BidarSms/inbound-settings'),
      apiClient.get<{ list: Approval[] }>('/BidarSms/approvals'),
    ]);
    setSettings({ enabled: config.enabled === true, bulkApprovalEnabled: config.bulkApprovalEnabled === true, bulkApprovalThreshold: Number.isInteger(config.bulkApprovalThreshold) ? config.bulkApprovalThreshold : 10 });
    setApprovals(queue.list || []);
  };
  useEffect(() => { void load().catch((error: unknown) => setMessage(error instanceof Error ? error.message : 'بارگذاری صف تأیید ناموفق بود.')); }, []);
  const save = async () => {
    setBusy(true); setMessage('');
    try {
      await apiClient.post('/BidarSms/inbound-settings', { enabled: settings.enabled, bulkApprovalEnabled: settings.bulkApprovalEnabled, bulkApprovalThreshold: settings.bulkApprovalThreshold });
      setMessage('تنظیمات تأیید گروهی ذخیره شد.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'ذخیره تنظیمات ناموفق بود.'); }
    finally { setBusy(false); }
  };
  const review = async (approval: Approval, decision: 'approve' | 'reject') => {
    setBusy(true); setMessage('');
    try {
      const result = await apiClient.post<{ status: string }>(`/BidarSmsApproval/${encodeURIComponent(approval.id)}/review`, { decision });
      setApprovals((current) => current.filter((item) => item.id !== approval.id));
      setMessage(result.status === 'approved' ? 'درخواست تأیید و ارسال شد.' : 'درخواست رد شد.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'بررسی درخواست ناموفق بود.'); }
    finally { setBusy(false); }
  };
  return <section aria-label="قوانین ارسال گروهی" className="space-y-4 rounded-xl border bg-white p-4 dark:bg-slate-900">
    <header><h3 className="font-semibold">قوانین ارسال گروهی</h3><p className="mt-1 text-xs text-slate-500">ارسال‌های بیشتر از حدنصاب تا تأیید مدیر در صف می‌مانند.</p></header>
    <div className="space-y-3 rounded-lg border p-3">
      <label className="flex items-center gap-2 text-sm"><input aria-label="تأیید مدیر برای پیامک گروهی" type="checkbox" checked={settings.bulkApprovalEnabled} onChange={(event) => setSettings((current) => ({ ...current, bulkApprovalEnabled: event.target.checked }))} />درخواست تأیید مدیر برای ارسال‌های بزرگ</label>
      <label className="block space-y-1 text-sm">حدنصاب گیرندگان برای تأیید<input aria-label="حدنصاب تأیید پیامک گروهی" type="number" min={1} max={10000} value={settings.bulkApprovalThreshold} onChange={(event) => setSettings((current) => ({ ...current, bulkApprovalThreshold: Math.max(1, Math.min(10000, Number(event.target.value) || 1)) }))} className="block w-40 rounded border p-2" /></label>
      <button type="button" onClick={() => void save()} disabled={busy} className="rounded border px-4 py-2 text-sm">ذخیره قوانین ارسال گروهی</button>
    </div>
    <div><h4 className="mb-2 text-sm font-semibold">درخواست‌های در انتظار تأیید</h4>
      {approvals.length === 0 ? <p className="text-sm text-slate-500">درخواستی در صف نیست.</p> : <ul className="divide-y rounded-lg border">{approvals.map((approval) => <li key={approval.id} className="space-y-2 p-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><strong>{approval.name}</strong><span>{approval.recipientCount} گیرنده</span></div><p className="whitespace-pre-wrap text-slate-600">{approval.message}</p><div className="flex gap-2"><button type="button" disabled={busy} onClick={() => void review(approval, 'approve')} className="rounded bg-emerald-600 px-3 py-1 text-white">تأیید و ارسال</button><button type="button" disabled={busy} onClick={() => void review(approval, 'reject')} className="rounded border px-3 py-1">رد درخواست</button></div></li>)}</ul>}
    </div>
    {message && <p role="status" className="text-sm">{message}</p>}
  </section>;
};
