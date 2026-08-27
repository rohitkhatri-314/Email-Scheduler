import { EmailRow } from '../../lib/types';
import { EmptyState, Spinner, StatusBadge, TimeBadge } from '../ui';

interface Props {
  view: 'scheduled' | 'sent';
  emails: EmailRow[];
  loading: boolean;
}

export function EmailTable({ view, emails, loading }: Props) {
  if (loading) {
    return (
      <div className="flex justify-center py-24 text-brand"><Spinner className="h-6 w-6" /></div>
    );
  }
  if (emails.length === 0) {
    return view === 'scheduled'
      ? <EmptyState title="No scheduled emails" subtitle="Hit Compose to schedule your first campaign." />
      : <EmptyState title="No sent emails yet" subtitle="Emails appear here once the worker delivers them." />;
  }

  return (
    <ul className="divide-y divide-gray-200">
      {emails.map((e) => (
        <li key={e.id} className="flex items-center gap-4 px-6 py-4 hover:bg-white">
          <span className="w-44 shrink-0 truncate text-sm text-gray-700">To: <span className="font-medium">{e.recipient}</span></span>
          <TimeBadge iso={view === 'sent' ? (e.sentAt ?? e.scheduledAt) : e.scheduledAt} />
          <span className="shrink-0 truncate text-sm font-semibold text-gray-900">{e.subject}</span>
          <span className="min-w-0 flex-1 truncate text-sm text-gray-400">- {e.bodyPreview}</span>
          {view === 'sent' && e.previewUrl && (
            <a href={e.previewUrl} target="_blank" rel="noreferrer" className="shrink-0 text-xs font-semibold text-brand hover:underline">
              Ethereal preview
            </a>
          )}
          {e.status === 'failed' && <span className="max-w-[160px] truncate text-xs text-red-600" title={e.error || ''}>{e.error}</span>}
          <StatusBadge status={e.status} />
        </li>
      ))}
    </ul>
  );
}
