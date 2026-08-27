# ReachInbox Email Scheduler

Production-grade slice of ReachInbox: API-driven email scheduling on **BullMQ + Redis**,
relational persistence on **Postgres**, fake SMTP via **Ethereal**, and a React dashboard
with real Google OAuth. **Zero cron jobs anywhere.**

## Run it

```powershell
docker compose up -d                     # redis (AOF) + postgres
cd backend; copy .env.example .env; npm i; npm run dev
# In a new terminal:
cd frontend; npm i; npm run dev      # http://localhost:5173 (proxies /api -> :4000)
```

Google OAuth: create an OAuth client (Web) with redirect URI
`http://localhost:4000/api/auth/google/callback`, put credentials in `backend/.env`.
Password fallback (Figma form): `demo@reachinbox.io` / `demo1234`
(gated by `ALLOW_PASSWORD_LOGIN`).

## Architecture

```
 Express API ──▶ Postgres (campaigns, emails = source of truth)
      │                ▲
      └─ addBulk ──▶ BullMQ delayed jobs (Redis, deterministic jobId `email-{id}`)
                           │
                     Worker pool (concurrency=N)
                           │  1) DB optimistic claim (scheduled→sending)   => idempotency
                           │  2) Redis Lua hourly counters (sender+campaign)
                           │  3) nodemailer → Ethereal SMTP
                           └─▶ DB status sent/failed (+ preview URL)
```

## Scheduling & persistence (no cron)

* Scheduling = DB row (`emails.scheduled_at`) **plus** a BullMQ *delayed* job with
  `jobId = email-{id}`. BullMQ stores jobs in Redis (AOF enabled), so delayed jobs
  survive process restarts and fire at the right time.
* Deterministic jobIds make enqueue **idempotent**: re-adding the same job is a no-op.
* **Boot reconciliation (one-shot, not cron):** on startup we (a) reset rows stuck in
  `sending` for >10 min (worker crashed mid-send) back to `scheduled`, and (b) for every
  `scheduled` row verify the BullMQ job exists (re-add if Redis was flushed). The DB is
  always the source of truth; Redis is the wake-up mechanism.
* **No duplicates / no double-send:** even if two workers pick the same job, only one can
  win the DB claim `UPDATE … WHERE status='scheduled'`. The loser returns immediately.
  The schedule API also honors an `Idempotency-Key` header (unique column on campaigns).

## Concurrency, delays & rate limits (all env-configurable)

| Knob | Env | Default | Mechanism |
|---|---|---|---|
| Worker concurrency | `WORKER_CONCURRENCY` | 5 | BullMQ `concurrency` (safe: DB claim serializes ownership) |
| Min delay between sends | `MIN_SEND_DELAY_MS` | **2000 ms** | Queue `limiter {max:1,duration}` — coordinated in Redis, holds across *all* worker instances |
| Per-sender hourly cap | `MAX_EMAILS_PER_HOUR_PER_SENDER` | 200 | Redis Lua INCR counters keyed `rl:h:sender:{id}:{hourWindow}` |
| Per-campaign hourly cap | UI “Hourly Limit” (fallback `DEFAULT_CAMPAIGN_HOURLY_LIMIT`) | 100 | Lua counter `rl:h:campaign:{id}:{hourWindow}` |

**How the hourly limit is enforced:** the worker runs one atomic Lua script that checks
*both* counters and increments only if both allow — safe with any number of workers or
API instances (no in-memory counts). When exhausted we **never drop the job**: the row is
rescheduled to `nextWindowStart + (seq % 1800) * MIN_SEND_DELAY_MS` and the job is put to
sleep with `job.moveToDelayed(...) + DelayedError`. The `seq`-based jitter preserves
in-campaign order inside the next window (best-effort ordering trade-off; fixed
clock-hour windows are used instead of sliding windows for simplicity and cheap Redis
state — counters expire after 2h).

**Behavior under load (1000+ emails at once):** recipients are staggered at schedule time
by the user’s “delay between emails”; anything that still collides is serialized by the
global 2 s limiter (≈1800 sends/h max throughput), and whatever exceeds the hourly cap
spills into subsequent hour windows automatically — the dashboard shows the new
`scheduled_at` live. Nothing is lost, duplicated, or failed due to throttling.

**Failures:** transient SMTP errors retry with exponential backoff (`MAX_ATTEMPTS=5`);
the `failed` listener releases the DB claim between attempts and marks `failed` only on
the final attempt. Ethereal preview URLs are stored and linked in the Sent table.

## Trade-offs / production notes

* Fixed hour windows vs sliding: simpler, O(1) Redis state; burst at window edges is
  bounded by the global limiter anyway.
* Ordering across campaigns in the same window is FIFO-ish, not strictly guaranteed.
* For real providers you’d swap `emailService` transports (SES/Postmark) and tighten
  per-tenant contracts; HTML sanitization (`sanitize-html`) should be added before prod.
