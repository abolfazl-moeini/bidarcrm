import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { apiClient } from '../../lib/api-client';
import { toPersianDigits } from '../../lib/currency';

type Currency = { id: string; name: string; code: string; exchangeRate: number; precision: number; isBase: boolean; isActive: boolean };

export const CurrencySettings: React.FC = () => {
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [rate, setRate] = useState('1');
  const [precision, setPrecision] = useState('2');
  const [baseCode, setBaseCode] = useState('IRR');
  const [message, setMessage] = useState('');
  const load = () => { void apiClient.get<{ list: Currency[] }>('/BidarCurrency?maxSize=200').then((response) => { setCurrencies(response.list || []); const base = response.list?.find((currency) => currency.isBase); if (base) setBaseCode(base.code); }).catch(() => setMessage('دریافت ارزها ناموفق بود.')); };
  useEffect(load, []);
  const create = async () => {
    const isoCode = code.trim().toUpperCase();
    const exchangeRate = Number(rate);
    const digits = Number(precision);
    if (!name.trim() || !/^[A-Z]{3}$/.test(isoCode) || !Number.isFinite(exchangeRate) || exchangeRate <= 0 || !Number.isInteger(digits) || digits < 0 || digits > 7) { setMessage('نام، کد سه‌حرفی، نرخ مثبت و دقت ۰ تا ۷ را بررسی کنید.'); return; }
    try { await apiClient.post('/BidarCurrency', { name: name.trim(), code: isoCode, exchangeRate, precision: digits, isBase: isoCode === baseCode, isActive: true }); setName(''); setCode(''); setMessage('ارز ذخیره شد.'); load(); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'ذخیره ارز ناموفق بود.'); }
  };
  const setBase = async (currency: Currency) => {
    try { for (const item of currencies.filter((row) => row.isBase && row.id !== currency.id)) await apiClient.put(`/BidarCurrency/${encodeURIComponent(item.id)}`, { isBase: false }); await apiClient.put(`/BidarCurrency/${encodeURIComponent(currency.id)}`, { isBase: true }); setBaseCode(currency.code); setMessage('ارز مبنا تغییر کرد.'); load(); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'تغییر ارز مبنا ناموفق بود.'); }
  };
  return <section className="space-y-4" aria-label="تنظیمات چند ارزی">
    <div><h2 className="text-lg font-bold">چند ارزی</h2><p className="text-sm text-slate-500">نرخ هر ارز بر حسب یک واحد از ارز مبنا ثبت می‌شود.</p></div>
    <label className="grid max-w-md gap-1 text-sm">ارز مبنا<select aria-label="ارز مبنا" value={baseCode} onChange={(event) => { const selected = currencies.find((currency) => currency.code === event.target.value); if (selected) void setBase(selected); else setBaseCode(event.target.value); }} className="rounded border p-2">{currencies.map((currency) => <option key={currency.id} value={currency.code}>{currency.code} · {currency.name}</option>)}{!currencies.some((currency) => currency.code === 'IRR') && <option value="IRR">IRR · ریال</option>}</select></label>
    <div className="grid gap-2 rounded-xl border p-4 sm:grid-cols-2 lg:grid-cols-5"><label className="grid gap-1 text-sm">نام ارز<input aria-label="نام ارز" value={name} onChange={(event) => setName(event.target.value)} className="rounded border p-2" /></label><label className="grid gap-1 text-sm">کد ایزو<input aria-label="کد ایزو" maxLength={3} value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} className="rounded border p-2 uppercase" /></label><label className="grid gap-1 text-sm">نرخ نسبت به مبنا<input aria-label="نرخ ارز" type="number" min="0.0000001" step="any" value={rate} onChange={(event) => setRate(event.target.value)} className="rounded border p-2" /></label><label className="grid gap-1 text-sm">دقت اعشار<input aria-label="دقت اعشار" type="number" min="0" max="7" value={precision} onChange={(event) => setPrecision(event.target.value)} className="rounded border p-2" /></label><button type="button" onClick={() => void create()} className="mt-5 inline-flex items-center justify-center gap-1 rounded bg-emerald-600 px-3 py-2 text-white"><Plus size={16} />افزودن ارز</button></div>
    {message && <p role="status" className="text-sm">{message}</p>}
    <div className="overflow-x-auto rounded-xl border"><table className="w-full text-sm"><thead><tr className="border-b bg-slate-50 text-right"><th className="p-3">ارز</th><th className="p-3">کد</th><th className="p-3">نرخ نسبت به مبنا</th><th className="p-3">اعشار</th><th className="p-3">وضعیت</th></tr></thead><tbody>{currencies.map((currency) => <tr key={currency.id} className="border-b last:border-0"><td className="p-3">{currency.name}</td><td className="p-3">{currency.code}</td><td className="p-3">{toPersianDigits(currency.exchangeRate)}</td><td className="p-3">{toPersianDigits(currency.precision)}</td><td className="p-3">{currency.isBase ? 'ارز مبنا' : <button type="button" onClick={() => void setBase(currency)} className="text-emerald-700">انتخاب به‌عنوان مبنا</button>}</td></tr>)}</tbody></table></div>
  </section>;
};
