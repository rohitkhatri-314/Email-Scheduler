import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RichTextEditor } from '../components/compose/RichTextEditor';
import { Button, Field, Input } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { campaignsApi, sendersApi } from '../lib/api';
import { parseLeadFile } from '../lib/csv';
import { toLocalInputValue } from '../lib/format';
import { Sender } from '../lib/types';

export function ComposePage() {
  const navigate = useNavigate();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const [senders, setSenders] = useState<Sender[]>([]);
  const [senderId, setSenderId] = useState('');
  const [recipients, setRecipients] = useState<string[]>([]);
  const [manual, setManual] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [startAt, setStartAt] = useState(toLocalInputValue(new Date(Date.now() + 60_000)));
  const [delaySeconds, setDelaySeconds] = useState(2);
  const [hourlyLimit, setHourlyLimit] = useState(100);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    sendersApi.list().then(({ senders }) => { setSenders(senders); setSenderId(senders[0]?.id ?? ''); });
  }, []);

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      const emails = await parseLeadFile(f);
      if (!emails.length) return toast('No email addresses found in file', 'error');
      setRecipients((prev) => Array.from(new Set([...prev, ...emails])));
      toast(`${emails.length} email address(es) detected`);
    } catch { toast('Could not parse file', 'error'); }
  };

  const addManual = () => {
    const v = manual.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return toast('Invalid email', 'error');
    setRecipients((p) => (p.includes(v) ? p : [...p, v]));
    setManual('');
  };

  const submit = async () => {
    if (!senderId) return toast('No sender accounts available', 'error');
    if (!recipients.length) return toast('Add at least one recipient (upload a list)', 'error');
    if (!subject.trim()) return toast('Subject is required', 'error');
    setBusy(true);
    try {
      const key = crypto.randomUUID();
      const res = await campaignsApi.schedule({
        senderId, recipients, subject: subject.trim(), bodyHtml: body || '<p>(no content)</p>',
        startAt: new Date(startAt).toISOString(), delaySeconds, hourlyLimit: hourlyLimit || null,
      }, key);
      toast(`Scheduled ${res.total} email(s)`);
      navigate('/');
    } catch (e: any) {
      toast(e.message, 'error');
    } finally { setBusy(false); }
  };

  const visible = useMemo(() => recipients.slice(0, 3), [recipients]);

  return (
    <div className="min-h-screen">
      <header className="flex items-center gap-3 p-4">
        <button onClick={() => navigate(-1)} className="text-gray-600 hover:text-gray-900">←</button>
        <h1 className="text-lg font-semibold">Compose New Email</h1>
        <div className="ml-auto">
          <Button variant="outline" loading={busy} onClick={submit}>Send Later</Button>
        </div>
      </header>

      <div className="mx-auto max-w-4xl space-y-6 px-6 pb-16 pt-4">
        <Field label="From">
          <select value={senderId} onChange={(e) => setSenderId(e.target.value)}
            className="rounded-lg bg-gray-100 px-3 py-2.5 text-xs font-medium outline-none">
            {senders.map((s) => <option key={s.id} value={s.id}>{s.label} — {s.fromAddress}</option>)}
          </select>
        </Field>

        <Field label="To">
          <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 pb-3">
            {visible.map((r) => (
              <span key={r} className="flex items-center gap-1 rounded-full border border-brand bg-brand-lighter px-2.5 py-1 text-[11px] text-gray-700">
                {r}
                <button onClick={() => setRecipients((p) => p.filter((x) => x !== r))} className="text-gray-400 hover:text-red-600">×</button>
              </span>
            ))}
            {recipients.length > 3 && <span className="rounded-full border border-brand px-2 py-1 text-[11px] font-semibold text-brand-dark">+{recipients.length - 3}</span>}
            <input value={manual} onChange={(e) => setManual(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addManual())}
              placeholder="add email…" className="min-w-[120px] bg-transparent text-xs outline-none" />
            <span className="ml-auto text-[11px] text-gray-400">{recipients.length} detected</span>
            <button onClick={() => fileRef.current?.click()} className="flex items-center gap-1 text-xs font-semibold text-brand hover:underline">
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 16V4m0 0l-4 4m4-4l4 4M4 20h16" /></svg>
              Upload List
            </button>
            <input ref={fileRef} type="file" accept=".csv,.txt,text/csv,text/plain" className="hidden"
              onChange={(e) => { onFile(e.target.files?.[0]); e.currentTarget.value = ''; }} />
          </div>
        </Field>

        <Field label="Subject">
          <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject"
            className="w-full border-b border-gray-200 bg-transparent pb-2 text-sm outline-none focus:border-brand" />
        </Field>

        <div className="flex flex-wrap items-center gap-6 pl-34">
          <label className="flex items-center gap-2 text-xs text-gray-600">
            Delay between 2 emails
            <input type="number" min={0} value={delaySeconds} onChange={(e) => setDelaySeconds(Number(e.target.value))}
              className="w-20 rounded border border-gray-200 px-2 py-1.5 text-xs outline-none" /> s
          </label>
          <label className="flex items-center gap-2 text-xs text-gray-600">
            Hourly Limit
            <input type="number" min={1} value={hourlyLimit} onChange={(e) => setHourlyLimit(Number(e.target.value))}
              className="w-20 rounded border border-gray-200 px-2 py-1.5 text-xs outline-none" />
          </label>
          <label className="flex items-center gap-2 text-xs text-gray-600">
            Start at
            <input type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)}
              className="rounded border border-gray-200 px-2 py-1.5 text-xs outline-none" />
          </label>
        </div>

        <RichTextEditor value={body} onChange={setBody} />
      </div>
    </div>
  );
}
