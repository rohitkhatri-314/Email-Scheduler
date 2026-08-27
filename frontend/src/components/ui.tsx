import { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';
import { EmailStatus } from '../lib/types';

export function Spinner({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
    </svg>
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'outline' | 'google';
  loading?: boolean;
}
export function Button({ variant = 'primary', loading, className = '', children, disabled, ...rest }: ButtonProps) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-60';
  const styles = {
    primary: 'bg-brand hover:bg-brand-dark text-white py-2.5 px-4',
    outline: 'border border-brand text-brand hover:bg-brand-lighter py-1.5 px-4 rounded-full text-xs font-semibold',
    google: 'w-full bg-brand-light hover:bg-[#d3ecdb] text-gray-800 py-3 rounded-lg',
  }[variant];
  return (
    <button className={`${base} ${styles} ${className}`} disabled={disabled || loading} {...rest}>
      {loading && <Spinner />}
      {children}
    </button>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  const { className = '', ...rest } = props;
  return <input className={`w-full rounded-lg bg-gray-100 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-brand/40 ${className}`} {...rest} />;
}

export function StatusBadge({ status }: { status: EmailStatus }) {
  const map: Record<EmailStatus, string> = {
    scheduled: 'bg-gray-100 text-gray-600',
    sending: 'bg-blue-100 text-blue-700',
    sent: 'bg-brand-light text-brand-dark',
    failed: 'bg-red-100 text-red-700',
  };
  return <span className={`rounded px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${map[status]}`}>{status}</span>;
}

export function TimeBadge({ iso }: { iso: string }) {
  const d = new Date(iso);
  const day = d.toLocaleDateString('en-US', { weekday: 'short' });
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' });
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded bg-orange-100 px-2 py-0.5 text-[11px] font-semibold text-orange-600">
      <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 3" /></svg>
      {day} {time}
    </span>
  );
}

export function EmptyState({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-24 text-center">
      <svg className="h-10 w-10 text-gray-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M3 8l9 6 9-6M4 6h16a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V7a1 1 0 011-1z" />
      </svg>
      <p className="text-sm font-semibold text-gray-700">{title}</p>
      <p className="text-xs text-gray-400">{subtitle}</p>
    </div>
  );
}

export function FullScreenLoader() {
  return (
    <div className="flex h-screen items-center justify-center text-brand"><Spinner className="h-8 w-8" /></div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-6">
      <span className="w-28 shrink-0 pt-2.5 text-xs font-medium text-gray-600">{label}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
