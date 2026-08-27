import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { EmailTable } from '../components/emails/EmailTable';
import { useAuth } from '../context/AuthContext';
import { emailsApi } from '../lib/api';
import { EmailRow, Stats } from '../lib/types';

export function DashboardPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [view, setView] = useState<'scheduled' | 'sent'>('scheduled');
  const [search, setSearch] = useState('');
  const [emails, setEmails] = useState<EmailRow[]>([]);
  const [stats, setStats] = useState<Stats>({ scheduled: 0, sent: 0 });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [list, s] = await Promise.all([emailsApi.list(view, search), emailsApi.stats()]);
      setEmails(list.emails);
      setStats(s);
    } finally {
      setLoading(false);
    }
  }, [view, search]);

  useEffect(() => { setLoading(true); load(); }, [load]);
  useEffect(() => { const t = setInterval(load, 8000); return () => clearInterval(t); }, [load]); // poll, not cron

  return (
    <div className="flex h-screen">
      {/* Sidebar */}
      <aside className="flex w-64 shrink-0 flex-col gap-4 border-r border-gray-200 bg-white p-4">
        <span className="px-1 text-2xl font-black tracking-tighter">RIB</span>

        <div className="flex items-center gap-2 rounded-lg bg-gray-100 p-3">
          {user?.avatarUrl
            ? <img src={user.avatarUrl} alt="" className="h-8 w-8 rounded-full" />
            : <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">{(user?.name || '?')[0]}</span>}
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold">{user?.name}</p>
            <p className="truncate text-[10px] text-gray-400">{user?.email}</p>
          </div>
        </div>

        <button onClick={() => navigate('/compose')}
          className="rounded-full border border-brand py-2 text-sm font-medium text-brand hover:bg-brand-lighter">
          Compose
        </button>

        <div>
          <p className="px-1 pb-2 text-[10px] font-semibold uppercase tracking-wider text-gray-400">Core</p>
          <NavButton active={view === 'scheduled'} label="Scheduled" count={stats.scheduled}
            icon={<svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 3" /></svg>}
            onClick={() => setView('scheduled')} />
          <NavButton active={view === 'sent'} label="Sent" count={stats.sent}
            icon={<svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" /></svg>}
            onClick={() => setView('sent')} />
        </div>
      </aside>

      {/* Main */}
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 p-4">
          <div className="relative w-[560px] max-w-full">
            <svg className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4-4" /></svg>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search"
              className="w-full rounded-lg bg-gray-100 py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-brand/40" />
          </div>
          <button onClick={load} title="Refresh" className="rounded p-1.5 text-gray-500 hover:bg-gray-100">
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12a9 9 0 11-2.6-6.4M21 3v6h-6" /></svg>
          </button>
          <div className="ml-auto flex items-center gap-3">
            {user?.avatarUrl && <img src={user.avatarUrl} alt="" className="h-8 w-8 rounded-full" />}
            <div className="text-right">
              <p className="text-xs font-semibold leading-tight">{user?.name}</p>
              <p className="text-[10px] leading-tight text-gray-400">{user?.email}</p>
            </div>
            <button onClick={signOut} className="text-xs font-semibold text-gray-500 hover:text-red-600">Logout</button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto border-t border-gray-200 bg-white/50">
          <EmailTable view={view} emails={emails} loading={loading} />
        </div>
      </main>
    </div>
  );
}

function NavButton({ active, label, count, icon, onClick }: { active: boolean; label: string; count: number; icon: any; onClick: () => void }) {
  return (
    <button onClick={onClick}
      className={`mb-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm ${active ? 'bg-brand-light font-semibold text-gray-900' : 'text-gray-600 hover:bg-gray-100'}`}>
      {icon}
      <span className="flex-1 text-left">{label}</span>
      <span className="text-xs text-gray-400">{count}</span>
    </button>
  );
}
