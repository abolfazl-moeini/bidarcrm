import React, { useEffect, useState } from 'react';
import { apiClient } from '../lib/api-client';

type PublicQuestion = { id: string; prompt: string; required: boolean; options: Array<{ id: string; label: string }> };
type PublicSurvey = { name: string; questions: PublicQuestion[] };

export const PublicSurveyPage: React.FC<{ token: string }> = ({ token }) => {
  const [survey, setSurvey] = useState<PublicSurvey | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    void apiClient.get<PublicSurvey>(`/BidarSurveyPublic/${encodeURIComponent(token)}`).then((result) => { if (alive) setSurvey(result); }).catch((cause: unknown) => { if (alive) setError(cause instanceof Error ? cause.message : 'این لینک نظرسنجی معتبر نیست.'); });
    return () => { alive = false; };
  }, [token]);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!survey) return;
    const missing = survey.questions.find((question) => question.required && !answers[question.id]);
    if (missing) { setError(`پاسخ پرسش «${missing.prompt}» الزامی است.`); return; }
    setError(''); setBusy(true);
    try { await apiClient.post(`/BidarSurveyPublic/${encodeURIComponent(token)}/response`, { answers }); setSubmitted(true); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'ثبت پاسخ ناموفق بود.'); }
    finally { setBusy(false); }
  };

  return <main dir="rtl" className="mx-auto min-h-screen max-w-2xl bg-slate-50 p-4 py-10 text-slate-900"><section className="space-y-5 rounded-2xl border bg-white p-6 shadow-sm">{submitted ? <div role="status" className="py-8 text-center"><h1 className="text-xl font-bold">سپاس از پاسخ شما</h1><p className="mt-2 text-sm text-slate-600">پاسخ شما ثبت شد.</p></div> : <><header><h1 className="text-xl font-bold">{survey?.name || 'نظرسنجی'}</h1><p className="mt-1 text-sm text-slate-500">لطفاً به پرسش‌های زیر پاسخ دهید.</p></header>{error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}{survey ? <form onSubmit={(event) => void submit(event)} className="space-y-5">{survey.questions.map((question, index) => <fieldset key={question.id} className="space-y-2 rounded-xl border p-4"><legend className="px-1 text-sm font-semibold">{index + 1}. {question.prompt}{question.required && <span className="text-rose-600"> *</span>}</legend>{question.options.map((option) => <label key={option.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50"><input type="radio" name={question.id} value={option.id} checked={answers[question.id] === option.id} onChange={() => setAnswers((current) => ({ ...current, [question.id]: option.id }))} />{option.label}</label>)}</fieldset>)}<button type="submit" disabled={busy} className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'در حال ثبت…' : 'ثبت پاسخ'}</button></form> : !error ? <p role="status">در حال دریافت نظرسنجی…</p> : null}</>}</section></main>;
};
