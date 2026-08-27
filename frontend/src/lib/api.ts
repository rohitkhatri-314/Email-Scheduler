import { EmailRow, SchedulePayload, Sender, Stats, User } from './types';

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const err: any = new Error(body.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

export const authApi = {
  me: () => api<{ user: User }>('/auth/me'),
  login: (email: string, password: string) => api<{ user: User }>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  logout: () => api<{ ok: true }>('/auth/logout', { method: 'POST' }),
};

export const sendersApi = { list: () => api<{ senders: Sender[] }>('/senders') };

export const emailsApi = {
  list: (view: 'scheduled' | 'sent', q: string) =>
    api<{ emails: EmailRow[] }>(`/emails?view=${view}&q=${encodeURIComponent(q)}`),
  stats: () => api<Stats>('/emails/stats'),
};

export const campaignsApi = {
  schedule: (payload: SchedulePayload, idempotencyKey: string) =>
    api<{ campaignId: string; total: number }>('/campaigns', {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(payload),
    }),
};
