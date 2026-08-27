import { pool } from './pool';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            BIGSERIAL PRIMARY KEY,
  email         TEXT UNIQUE NOT NULL,
  name          TEXT NOT NULL DEFAULT '',
  avatar_url    TEXT,
  password_hash TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sender_accounts (
  id           BIGSERIAL PRIMARY KEY,
  label        TEXT NOT NULL,
  from_address TEXT NOT NULL,
  smtp_host    TEXT NOT NULL,
  smtp_port    INT  NOT NULL,
  smtp_secure  BOOLEAN NOT NULL DEFAULT true,
  smtp_user    TEXT NOT NULL,
  smtp_pass    TEXT NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS campaigns (
  id              BIGSERIAL PRIMARY KEY,
  user_id         BIGINT REFERENCES users(id),
  sender_id       BIGINT REFERENCES sender_accounts(id),
  subject         TEXT NOT NULL,
  body_html       TEXT NOT NULL,
  start_at        TIMESTAMPTZ NOT NULL,
  delay_ms        INT NOT NULL DEFAULT 0,
  hourly_limit    INT,                      -- NULL => env default
  total           INT NOT NULL DEFAULT 0,
  idempotency_key TEXT UNIQUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS emails (
  id           BIGSERIAL PRIMARY KEY,
  campaign_id  BIGINT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  recipient    TEXT NOT NULL,
  seq          INT NOT NULL,                 -- position inside campaign (order + jitter)
  status       TEXT NOT NULL DEFAULT 'scheduled',  -- scheduled|sending|sent|failed
  scheduled_at TIMESTAMPTZ NOT NULL,
  sent_at      TIMESTAMPTZ,
  attempts     INT NOT NULL DEFAULT 0,
  message_id   TEXT,
  preview_url  TEXT,                         -- Ethereal web preview
  error        TEXT,
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_emails_status_sched ON emails(status, scheduled_at);
CREATE INDEX IF NOT EXISTS idx_emails_status_sent  ON emails(status, sent_at DESC);
`;

export async function migrate(): Promise<void> {
  await pool.query(SCHEMA);
}
