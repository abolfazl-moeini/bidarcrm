import React, { useEffect, useState } from 'react';
import { apiClient } from '../../lib/api-client';

type SmsMessage = { id: string; phoneNumber: string; body: string; status: string; scheduledAt?: string };
const statusLabels: Record<string, string> = { sent: 'ارسال‌شده', delivered: 'تحویل‌شده', scheduled: 'زمان‌بندی‌شده', processing: 'در حال ارسال', failed: 'ناموفق', received: 'دریافت‌شده' };

export const SmsMessageHistory: React.FC = () => {
  const [messages, setMessages] = useState<SmsMessage[]>([]);
  useEffect(() => {
    let active = true;
    apiClient.get<{ list: SmsMessage[] }>('/BidarSmsMessage?maxSize=100&orderBy=createdAt&order=desc')
      .then((result) => { if (active) setMessages(result.list || []); })
      .catch(() => { if (active) setMessages([]); });
    return () => { active = false; };
  }, []);
  return <section aria-label="تاریخچه پیامک‌ها" className="space-y-2 rounded-xl border bg-white p-4 dark:bg-slate-900">
    <h3 className="font-semibold">تاریخچه پیامک‌ها</h3>
    {messages.length === 0 ? <p className="text-sm text-slate-500">پیامکی برای نمایش وجود ندارد.</p> : <div className="overflow-x-auto"><table className="w-full text-right text-xs"><thead><tr><th className="p-2">شماره</th><th className="p-2">متن</th><th className="p-2">وضعیت</th><th className="p-2">زمان ارسال</th></tr></thead><tbody>{messages.map((item) => <tr key={item.id} className="border-t"><td className="p-2" dir="ltr">{item.phoneNumber}</td><td className="max-w-xs truncate p-2">{item.body}</td><td className="p-2">{statusLabels[item.status] || item.status}</td><td className="p-2" dir="ltr">{item.scheduledAt || '—'}</td></tr>)}</tbody></table></div>}
  </section>;
};
