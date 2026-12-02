import React, { useEffect, useState } from 'react';
import { Clipboard, MessageSquare, Send } from 'lucide-react';
import { apiClient } from '../../lib/api-client';
import { toPersianDigits } from '../../lib/iran-format';

type Survey = { id: string; name: string; status: string };
type SurveyResponse = { id: string; surveyName?: string; name?: string; score: number; maxScore: number; percentage: number; submittedAt?: string };
type Invitation = { token: string; url: string; expiresInDays: number };

export const ContactSurveys: React.FC<{ contact: { id: string; name?: string; firstName?: string; lastName?: string; phoneNumber?: string; emailAddress?: string } }> = ({ contact }) => {
  const [surveys, setSurveys] = useState<Survey[]>([]);
  const [responses, setResponses] = useState<SurveyResponse[]>([]);
  const [surveyId, setSurveyId] = useState('');
  const [inviteUrl, setInviteUrl] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let active = true;
    void apiClient.get<{ list: Survey[]; responses: SurveyResponse[] }>(`/BidarSurveyAdmin?contactId=${encodeURIComponent(contact.id)}`).then((data) => {
      if (!active) return;
      setSurveys((data.list || []).filter((survey) => survey.status === 'Active'));
      setResponses(data.responses || []);
    }).catch(() => { if (active) setResponses([]); });
    return () => { active = false; };
  }, [contact.id]);

  const createInvitation = async () => {
    if (!surveyId) return;
    setError(''); setInviteUrl('');
    try {
      const invitation = await apiClient.post<Invitation>('/BidarSurveyInvitation', { surveyId, contactId: contact.id });
      setInviteUrl(new URL(invitation.url, window.location.origin).toString());
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'ساخت لینک نظرسنجی ناموفق بود.'); }
  };
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(inviteUrl); setCopied(true); window.setTimeout(() => setCopied(false), 1800); }
    catch { setError('کپی لینک در این مرورگر ممکن نیست.'); }
  };
  const contactName = contact.name || `${contact.firstName || ''} ${contact.lastName || ''}`.trim();
  const message = `سلام ${contactName}، لطفاً در نظرسنجی ما شرکت کنید: ${inviteUrl}`;

  return <section className="space-y-3 rounded-xl border p-4" aria-label="نظرسنجی‌های شخص">
    <div className="flex items-center justify-between gap-2"><h2 className="font-bold">نظرسنجی</h2><span className="text-xs text-slate-500">{toPersianDigits(responses.length)} پاسخ</span></div>
    {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    <div className="flex flex-wrap gap-2"><label className="sr-only" htmlFor={`survey-select-${contact.id}`}>انتخاب نظرسنجی</label><select id={`survey-select-${contact.id}`} aria-label="انتخاب نظرسنجی" value={surveyId} onChange={(event) => setSurveyId(event.target.value)} className="min-w-48 rounded border p-2 text-sm"><option value="">انتخاب نظرسنجی فعال</option>{surveys.map((survey) => <option key={survey.id} value={survey.id}>{survey.name}</option>)}</select><button type="button" onClick={() => void createInvitation()} disabled={!surveyId} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs text-white disabled:opacity-50"><Send size={14} />ساخت لینک نظرسنجی</button></div>
    {inviteUrl && <div role="status" className="space-y-2 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-900"><p className="break-all">{inviteUrl}</p><div className="flex flex-wrap gap-2"><button type="button" onClick={() => void copyLink()} className="inline-flex items-center gap-1 rounded border px-2 py-1"><Clipboard size={13} />{copied ? 'کپی شد' : 'کپی لینک'}</button>{contact.phoneNumber && <a className="inline-flex items-center gap-1 rounded border px-2 py-1" href={`sms:${encodeURIComponent(contact.phoneNumber)}?body=${encodeURIComponent(message)}`}><MessageSquare size={13} />ارسال پیامک</a>}{contact.emailAddress && <a className="rounded border px-2 py-1" href={`mailto:${encodeURIComponent(contact.emailAddress)}?subject=${encodeURIComponent('دعوت به نظرسنجی')}&body=${encodeURIComponent(message)}`}>ارسال ایمیل</a>}<span className="self-center">اعتبار لینک: ۷ روز</span></div></div>}
    {responses.length ? <ul className="divide-y">{responses.map((response) => <li key={response.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm"><span>{response.surveyName || response.name || 'پاسخ نظرسنجی'} · {response.submittedAt || '—'}</span><span>{toPersianDigits(response.score)} از {toPersianDigits(response.maxScore)} ({toPersianDigits(response.percentage)}٪)</span></li>)}</ul> : <p className="text-sm text-slate-500">هنوز پاسخی برای این شخص ثبت نشده است.</p>}
  </section>;
};
