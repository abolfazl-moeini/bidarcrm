import React, { useEffect, useState } from 'react';
import { apiClient } from '../../lib/api-client';

type Item = { id: string; name: string; title?: string; adCost?: number; isActive?: boolean; parentId?: string; color?: string };
type Resource = 'BidarLeadSource' | 'BidarLossReason' | 'BidarCustomerGroup';

/** Editable lead source, loss reason, and hierarchical customer group dictionaries. */
export const LeadConfiguration: React.FC = () => {
  const [active, setActive] = useState<Resource>('BidarLeadSource');
  const [items, setItems] = useState<Item[]>([]);
  const [name, setName] = useState('');
  const [adCost, setAdCost] = useState('');
  const [parentId, setParentId] = useState('');
  const [color, setColor] = useState('#0f766e');
  const [editingCostId, setEditingCostId] = useState('');
  const [editingCost, setEditingCost] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const load = async (resource: Resource = active) => {
    setError('');
    try {
      const response = await apiClient.get<{ list: Item[] }>(`/${resource}?maxSize=100`);
      setItems(response.list || []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'دریافت تنظیمات ناموفق بود');
    }
  };
  useEffect(() => { void load(active); }, [active]);

  const add = async () => {
    if (!name.trim()) { setError('عنوان الزامی است.'); return; }
    setSaving(true);
    setError('');
    try {
      const data: Record<string, unknown> = { name: name.trim(), isActive: true };
      if (active === 'BidarLeadSource' && adCost !== '') data.adCost = Number(adCost);
      if (active === 'BidarCustomerGroup' && parentId) data.parentId = parentId;
      if (active === 'BidarCustomerGroup') data.color = color;
      await apiClient.post(`/${active}`, data);
      setName(''); setAdCost(''); setParentId(''); setColor('#0f766e');
      await load(active);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'ذخیره تنظیمات ناموفق بود');
    } finally { setSaving(false); }
  };

  const toggle = async (item: Item) => {
    try {
      await apiClient.put(`/${active}/${item.id}`, { isActive: item.isActive === false });
      await load(active);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تغییر وضعیت ناموفق بود');
    }
  };

  const saveCost = async (item: Item) => {
    const value = Number(editingCost);
    if (!Number.isFinite(value) || value < 0) { setError('هزینه تبلیغات باید عددی نامنفی باشد.'); return; }
    try {
      await apiClient.put(`/BidarLeadSource/${item.id}`, { adCost: value });
      setEditingCostId(''); setEditingCost(''); await load('BidarLeadSource');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'ذخیره هزینه تبلیغات ناموفق بود'); }
  };

  const tabs: Array<{ id: Resource; title: string }> = [
    { id: 'BidarLeadSource', title: 'شیوه‌های آشنایی' },
    { id: 'BidarLossReason', title: 'دلایل شکست' },
    { id: 'BidarCustomerGroup', title: 'گروه‌های مشتری' },
  ];
  return <section className="space-y-4" dir="rtl">
    <header><h2 className="text-lg font-bold">شیوه‌های آشنایی، دلایل شکست و گروه مشتری</h2><p className="text-sm text-slate-500">موارد فعال در فرم‌های فروش و پرونده مشتری را مدیریت کنید.</p></header>
    <div role="tablist" className="flex gap-2 border-b">{tabs.map((tab) => <button key={tab.id} role="tab" aria-selected={active === tab.id} onClick={() => setActive(tab.id)} className="px-3 py-2 text-sm">{tab.title}</button>)}</div>
    <div className="grid gap-3 rounded-xl border p-4 sm:grid-cols-3">
      <label className="space-y-1 text-sm">{active === 'BidarLeadSource' ? 'نام شیوه آشنایی' : active === 'BidarLossReason' ? 'عنوان دلیل شکست' : 'نام گروه'}<input aria-label={active === 'BidarLeadSource' ? 'نام شیوه آشنایی' : active === 'BidarLossReason' ? 'عنوان دلیل شکست' : 'نام گروه'} value={name} onChange={(event) => setName(event.target.value)} className="w-full rounded border p-2" /></label>
      {active === 'BidarLeadSource' && <label className="space-y-1 text-sm">هزینه تبلیغات<input aria-label="هزینه تبلیغات" type="number" min="0" value={adCost} onChange={(event) => setAdCost(event.target.value)} className="w-full rounded border p-2" /></label>}
      {active === 'BidarCustomerGroup' && <label className="space-y-1 text-sm">گروه والد<select aria-label="گروه والد" value={parentId} onChange={(event) => setParentId(event.target.value)} className="w-full rounded border p-2"><option value="">گروه اصلی</option>{items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
      {active === 'BidarCustomerGroup' && <label className="space-y-1 text-sm">رنگ گروه<input aria-label="رنگ گروه" type="color" value={color} onChange={(event) => setColor(event.target.value)} className="h-10 w-full rounded border p-1" /></label>}
      <button type="button" onClick={add} disabled={saving} className="self-end rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{active === 'BidarLeadSource' ? 'افزودن شیوه آشنایی' : active === 'BidarLossReason' ? 'افزودن دلیل شکست' : 'افزودن گروه'}</button>
    </div>
    {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
    <ul className="divide-y rounded-xl border">{items.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm"><span className={`flex items-center gap-2 ${item.isActive === false ? 'text-slate-400 line-through' : ''}`}>{active === 'BidarCustomerGroup' && <i aria-label={`رنگ ${item.name}`} className="h-4 w-1 rounded-full" style={{ backgroundColor: item.color || '#0f766e' }} />}{item.name}</span><div className="flex items-center gap-3">{active === 'BidarLeadSource' && <><span>{Number(item.adCost || 0).toLocaleString('fa-IR')} ریال</span>{editingCostId === item.id ? <><input aria-label="هزینه جدید تبلیغات" type="number" min="0" value={editingCost} onChange={(event) => setEditingCost(event.target.value)} className="w-32 rounded border p-1" /><button type="button" onClick={() => void saveCost(item)} className="text-xs text-emerald-700">ذخیره هزینه تبلیغات</button></> : <button type="button" aria-label={`ویرایش هزینه تبلیغات ${item.name}`} onClick={() => { setEditingCostId(item.id); setEditingCost(String(item.adCost || 0)); }} className="text-xs text-emerald-700">+$</button>}</>}<button type="button" aria-label={`${item.isActive === false ? 'فعال کردن' : 'غیرفعال کردن'} ${item.name}`} onClick={() => void toggle(item)} className="text-xs text-emerald-700">{item.isActive === false ? 'فعال' : 'غیرفعال'}</button></div></li>)}</ul>
  </section>;
};
