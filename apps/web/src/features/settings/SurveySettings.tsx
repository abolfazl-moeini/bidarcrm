import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { apiClient } from '../../lib/api-client';
import { toPersianDigits } from '../../lib/iran-format';

type SurveyOption = { id: string; label: string; score: number };
type SurveyQuestion = { id: string; prompt: string; required: boolean; options: SurveyOption[] };
type Survey = { id: string; name: string; description?: string; status: 'Draft' | 'Active' | 'Archived'; questions: SurveyQuestion[] };
type Results = { aggregate: { responses: number; averageScore: number; averagePercentage: number }; list: Array<{ id: string; contactId: string; score: number; maxScore: number; percentage: number; submittedAt: string }> };

const makeQuestion = (index: number): SurveyQuestion => ({
  id: `question-${index + 1}`,
  prompt: '',
  required: true,
  options: [{ id: `question-${index + 1}-option-1`, label: '', score: 0 }, { id: `question-${index + 1}-option-2`, label: '', score: 1 }],
});

export const SurveySettings: React.FC = () => {
  const [surveys, setSurveys] = useState<Survey[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<'Draft' | 'Active'>('Draft');
  const [questions, setQuestions] = useState<SurveyQuestion[]>([makeQuestion(0)]);
  const [results, setResults] = useState<Results | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const loadSurveys = async () => {
    try { const response = await apiClient.get<{ list: Survey[] }>('/BidarSurveyAdmin'); setSurveys(response.list || []); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'دریافت نظرسنجی‌ها ناموفق بود.'); }
  };
  useEffect(() => { void loadSurveys(); }, []);

  const updateQuestion = (index: number, update: Partial<SurveyQuestion>) => setQuestions((current) => current.map((question, position) => position === index ? { ...question, ...update } : question));
  const updateOption = (questionIndex: number, optionIndex: number, update: Partial<SurveyOption>) => setQuestions((current) => current.map((question, position) => position === questionIndex ? { ...question, options: question.options.map((option, index) => index === optionIndex ? { ...option, ...update } : option) } : question));
  const saveSurvey = async () => {
    setError(''); setMessage('');
    if (!name.trim()) { setError('نام نظرسنجی را وارد کنید.'); return; }
    if (!questions.length || questions.some((question) => !question.prompt.trim() || question.options.length < 2 || question.options.some((option) => !option.label.trim() || !Number.isFinite(Number(option.score)) || Number(option.score) < 0))) {
      setError('هر پرسش به متن و دست‌کم دو گزینه با وزن معتبر نیاز دارد.'); return;
    }
    setBusy(true);
    try {
      await apiClient.post('/BidarSurvey', { name: name.trim(), description: description.trim(), status, questions: questions.map((question) => ({ ...question, options: question.options.map((option) => ({ ...option, score: Number(option.score) })) })) });
      setName(''); setDescription(''); setStatus('Draft'); setQuestions([makeQuestion(0)]); setMessage('نظرسنجی ذخیره شد.'); await loadSurveys();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'ذخیره نظرسنجی ناموفق بود.'); }
    finally { setBusy(false); }
  };
  const loadResults = async (survey: Survey) => {
    setError('');
    try { setResults(await apiClient.get<Results>(`/BidarSurvey/${encodeURIComponent(survey.id)}/results`)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'دریافت نتایج ناموفق بود.'); }
  };

  return <section className="space-y-5" dir="rtl">
    <header><h2 className="text-lg font-bold">نظرسنجی</h2><p className="text-sm text-slate-500">پرسش‌های امتیازی بسازید و نتیجهٔ پاسخ‌ها را ببینید.</p></header>
    {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    {message && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}
    <div className="space-y-4 rounded-xl border bg-white p-4 dark:bg-slate-900">
      <h3 className="font-semibold">ایجاد نظرسنجی جدید</h3>
      <div className="grid gap-3 sm:grid-cols-2"><label className="space-y-1 text-sm">نام نظرسنجی<input aria-label="نام نظرسنجی" value={name} onChange={(event) => setName(event.target.value)} className="block w-full rounded border p-2" /></label><label className="space-y-1 text-sm">وضعیت نظرسنجی<select aria-label="وضعیت نظرسنجی" value={status} onChange={(event) => setStatus(event.target.value as 'Draft' | 'Active')} className="block w-full rounded border p-2"><option value="Draft">پیش‌نویس</option><option value="Active">فعال</option></select></label></div>
      <label className="block space-y-1 text-sm">توضیحات<textarea aria-label="توضیحات نظرسنجی" value={description} onChange={(event) => setDescription(event.target.value)} className="block w-full rounded border p-2" /></label>
      {questions.map((question, questionIndex) => <fieldset key={question.id} className="space-y-3 rounded-lg border p-3"><legend className="px-1 text-sm font-semibold">پرسش {toPersianDigits(questionIndex + 1)}</legend><div className="flex gap-2"><input aria-label={`متن پرسش ${questionIndex + 1}`} value={question.prompt} onChange={(event) => updateQuestion(questionIndex, { prompt: event.target.value })} placeholder="متن پرسش" className="min-w-0 flex-1 rounded border p-2 text-sm" /><label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={question.required} onChange={(event) => updateQuestion(questionIndex, { required: event.target.checked })} />اجباری</label><button type="button" aria-label={`حذف پرسش ${questionIndex + 1}`} onClick={() => setQuestions((current) => current.filter((_, index) => index !== questionIndex))} disabled={questions.length === 1} className="rounded border p-2 disabled:opacity-40"><Trash2 size={15} /></button></div>
        {question.options.map((option, optionIndex) => <div key={option.id} className="grid grid-cols-[1fr_7rem_auto] gap-2"><input aria-label={`گزینه ${optionIndex + 1} پرسش ${questionIndex + 1}`} value={option.label} onChange={(event) => updateOption(questionIndex, optionIndex, { label: event.target.value })} placeholder="متن گزینه" className="rounded border p-2 text-sm" /><input aria-label={`وزن گزینه ${optionIndex + 1} پرسش ${questionIndex + 1}`} type="number" min="0" step="0.1" value={option.score} onChange={(event) => updateOption(questionIndex, optionIndex, { score: Number(event.target.value) })} className="rounded border p-2 text-sm" /><button type="button" aria-label={`حذف گزینه ${optionIndex + 1} پرسش ${questionIndex + 1}`} disabled={question.options.length <= 2} onClick={() => updateQuestion(questionIndex, { options: question.options.filter((_, index) => index !== optionIndex) })} className="rounded border px-2 disabled:opacity-40"><Trash2 size={14} /></button></div>)}
        <button type="button" onClick={() => updateQuestion(questionIndex, { options: [...question.options, { id: `${question.id}-option-${question.options.length + 1}`, label: '', score: question.options.length }] })} className="text-xs text-emerald-700">+ افزودن گزینه</button></fieldset>)}
      <div className="flex flex-wrap gap-2"><button type="button" onClick={() => setQuestions((current) => [...current, makeQuestion(current.length)])} className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-sm"><Plus size={15} />افزودن پرسش</button><button type="button" disabled={busy} onClick={() => void saveSurvey()} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm text-white disabled:opacity-50">{busy ? 'در حال ذخیره…' : 'ذخیره نظرسنجی'}</button></div>
    </div>
    <section className="space-y-3 rounded-xl border bg-white p-4 dark:bg-slate-900"><h3 className="font-semibold">نظرسنجی‌های ثبت‌شده</h3>{surveys.length ? surveys.map((survey) => <article key={survey.id} className="flex flex-wrap items-center justify-between gap-3 border-b py-3 last:border-0"><div><p className="font-medium">{survey.name}</p><p className="text-xs text-slate-500">{survey.status === 'Active' ? 'فعال' : survey.status === 'Archived' ? 'بایگانی‌شده' : 'پیش‌نویس'} · {toPersianDigits(survey.questions?.length || 0)} پرسش</p></div><button type="button" onClick={() => void loadResults(survey)} className="rounded-lg border px-3 py-1.5 text-xs">نتیجه نظرسنجی</button></article>) : <p className="text-sm text-slate-500">هنوز نظرسنجی‌ای ساخته نشده است.</p>}</section>
    {results && <section aria-label="نتیجه نظرسنجی" className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4"><h3 className="font-semibold">نتیجه نظرسنجی: {toPersianDigits(results.aggregate.responses)} پاسخ</h3><p className="text-sm">میانگین امتیاز: {toPersianDigits(results.aggregate.averageScore)} · رضایت میانگین: {toPersianDigits(results.aggregate.averagePercentage)}٪</p><ul className="divide-y">{results.list.map((response) => <li key={response.id} className="flex justify-between py-2 text-sm"><span>شخص: {response.contactId}</span><span>{toPersianDigits(response.score)} از {toPersianDigits(response.maxScore)} · {toPersianDigits(response.percentage)}٪</span></li>)}</ul></section>}
  </section>;
};
