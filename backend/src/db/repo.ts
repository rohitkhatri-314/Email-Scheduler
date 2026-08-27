import { query, withTransaction } from './pool';

export interface UserRow { id: string; email: string; name: string; avatar_url: string | null; password_hash: string | null; }
export interface SenderRow { id: string; label: string; from_address: string; smtp_host: string; smtp_port: number; smtp_secure: boolean; smtp_user: string; smtp_pass: string; }
export interface EmailFull {
  id: string; recipient: string; seq: number; status: string; scheduled_at: Date;
  campaign_id: string; subject: string; body_html: string; hourly_limit: number | null;
  sender_id: string; label: string; from_address: string; smtp_host: string; smtp_port: number; smtp_secure: boolean; smtp_user: string; smtp_pass: string;
}

/* ---------- users ---------- */
export const getUserById = async (id: string) => (await query<UserRow>('SELECT * FROM users WHERE id=$1', [id]))[0];
export const getUserByEmail = async (email: string) => (await query<UserRow>('SELECT * FROM users WHERE email=$1', [email]))[0];

export async function upsertGoogleUser(profile: { email: string; name: string; picture: string | null }): Promise<UserRow> {
  const rows = await query<UserRow>(
    `INSERT INTO users (email, name, avatar_url) VALUES ($1,$2,$3)
     ON CONFLICT (email) DO UPDATE SET name=EXCLUDED.name, avatar_url=COALESCE(EXCLUDED.avatar_url, users.avatar_url)
     RETURNING *`,
    [profile.email, profile.name, profile.picture],
  );
  return rows[0];
}

/* ---------- senders ---------- */
export const listSenders = () => query<SenderRow>('SELECT * FROM sender_accounts ORDER BY id');
export const countSenders = async () => Number((await query(`SELECT count(*)::int AS n FROM sender_accounts`))[0].n);
export async function insertSender(s: Omit<SenderRow, 'id' | 'created_at'>): Promise<void> {
  await query(
    `INSERT INTO sender_accounts (label, from_address, smtp_host, smtp_port, smtp_secure, smtp_user, smtp_pass)
     VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [s.label, s.from_address, s.smtp_host, s.smtp_port, s.smtp_secure, s.smtp_user, s.smtp_pass],
  );
}

/* ---------- campaigns / emails ---------- */
export async function createCampaign(input: {
  userId: string | null; senderId: string; subject: string; bodyHtml: string;
  startAt: Date; delayMs: number; hourlyLimit: number | null; recipients: string[]; idempotencyKey: string | null;
}): Promise<{ campaignId: string; emails: { id: string; scheduledAt: Date }[] }> {
  return withTransaction(async (q) => {
    const camp = await q(
      `INSERT INTO campaigns (user_id, sender_id, subject, body_html, start_at, delay_ms, hourly_limit, total, idempotency_key)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
      [input.userId, input.senderId, input.subject, input.bodyHtml, input.startAt, input.delayMs, input.hourlyLimit, input.recipients.length, input.idempotencyKey],
    );
    const campaignId = camp[0].id as string;
    const rows = await q(
      `INSERT INTO emails (campaign_id, recipient, seq, scheduled_at)
       SELECT $1, r.recipient, r.seq, $2::timestamptz + (r.seq * $3 || ' milliseconds')::interval
       FROM unnest($4::text[], $5::int[]) AS r(recipient, seq)
       RETURNING id, scheduled_at`,
      [campaignId, input.startAt.toISOString(), input.delayMs, input.recipients, input.recipients.map((_, i) => i)],
    );
    return { campaignId, emails: rows.map((r: any) => ({ id: r.id as string, scheduledAt: new Date(r.scheduled_at) })) };
  });
}

export const findCampaignByIdempotencyKey = async (key: string) =>
  (await query(`SELECT id, total FROM campaigns WHERE idempotency_key=$1`, [key]))[0];

/** Optimistic claim: guarantees a job is processed by exactly one worker. */
export async function claimEmail(id: string): Promise<boolean> {
  const rows = await query(
    `UPDATE emails SET status='sending', updated_at=now() WHERE id=$1 AND status='scheduled' RETURNING id`,
    [id],
  );
  return rows.length === 1;
}

export const markSent = (id: string, messageId: string, previewUrl: string | null) =>
  query(`UPDATE emails SET status='sent', sent_at=now(), message_id=$2, preview_url=$3, error=NULL, updated_at=now()
         WHERE id=$1 AND status='sending'`, [id, messageId, previewUrl]);

export const markFailed = (id: string, error: string) =>
  query(`UPDATE emails SET status='failed', error=$2, attempts=attempts+1, updated_at=now()
         WHERE id=$1 AND status='sending'`, [id, error]);

/** Non-final failure: release claim so the BullMQ retry can re-claim. */
export const releaseClaim = (id: string, error: string, attempts: number) =>
  query(`UPDATE emails SET status='scheduled', error=$3, attempts=$2, updated_at=now()
         WHERE id=$1 AND status='sending'`, [id, attempts, error]);

/** Rate-limited: push into next window, keep single source of truth in DB. */
export const reschedule = (id: string, runAt: Date) =>
  query(`UPDATE emails SET status='scheduled', scheduled_at=$2, updated_at=now()
         WHERE id=$1 AND status='sending'`, [id, runAt]);

export const getEmailFull = async (id: string) =>
  (await query<EmailFull>(
    `SELECT e.*, c.subject, c.body_html, c.hourly_limit,
            s.id AS sender_id, s.label, s.from_address, s.smtp_host, s.smtp_port, s.smtp_secure, s.smtp_user, s.smtp_pass
     FROM emails e
     JOIN campaigns c ON c.id = e.campaign_id
     JOIN sender_accounts s ON s.id = c.sender_id
     WHERE e.id=$1`, [id],
  ))[0];

/* ---------- dashboard ---------- */
export type View = 'scheduled' | 'sent';

export async function listEmails(view: View, search: string): Promise<any[]> {
  const filter = view === 'scheduled' ? `e.status IN ('scheduled','sending')` : `e.status IN ('sent','failed')`;
  const order = view === 'scheduled' ? `e.scheduled_at ASC` : `COALESCE(e.sent_at, e.updated_at) DESC`;
  const params: any[] = [];
  let searchClause = '';
  if (search.trim()) {
    params.push(`%${search.trim()}%`);
    searchClause = `AND (e.recipient ILIKE $1 OR c.subject ILIKE $1)`;
  }
  return query(
    `SELECT e.id, e.recipient, e.status, e.scheduled_at, e.sent_at, e.preview_url, e.error,
            c.subject, c.body_html
     FROM emails e JOIN campaigns c ON c.id = e.campaign_id
     WHERE ${filter} ${searchClause}
     ORDER BY ${order}
     LIMIT 200`,
    params,
  );
}

export async function getStats() {
  const r = await query(
    `SELECT count(*) FILTER (WHERE status IN ('scheduled','sending'))::int AS scheduled,
            count(*) FILTER (WHERE status IN ('sent','failed'))::int       AS sent
     FROM emails`,
  );
  return r[0] as { scheduled: number; sent: number };
}

/* ---------- restart reconciliation helpers ---------- */
export const resetStuckSending = (olderThanMinutes: number) =>
  query(`UPDATE emails SET status='scheduled', updated_at=now()
         WHERE status='sending' AND updated_at < now() - ($1 || ' minutes')::interval`, [olderThanMinutes]);

export const listScheduledForReconcile = () =>
  query<{ id: string; scheduled_at: Date }>(`SELECT id, scheduled_at FROM emails WHERE status IN ('scheduled','sending')`);
