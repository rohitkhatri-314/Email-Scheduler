import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import { config } from './config';
import { migrate } from './db/schema';
import { pool, query } from './db/pool';
import * as repo from './db/repo';
import { queue, addSendJob, jobIdFor } from './queue/queue';
import { startWorker } from './queue/worker';
import { createEtherealAccount } from './services/emailService';
import { authRouter, publicUser } from './routes/auth';
import { sendersRouter } from './routes/senders';
import { campaignsRouter } from './routes/campaigns';
import { emailsRouter } from './routes/emails';
import { cookie, requireAuth, AuthRequest } from './middleware/auth';

/** One-time boot reconciliation (NOT cron): makes DB and Redis agree after any restart/crash. */
async function reconcile(): Promise<void> {
  await repo.resetStuckSending(10); // crashed mid-send => back to scheduled
  const rows = await repo.listScheduledForReconcile();
  for (let i = 0; i < rows.length; i += 50) {
    const chunk = rows.slice(i, i + 50);
    await Promise.all(chunk.map(async (r) => {
      const job = await queue.getJob(jobIdFor(r.id));
      if (!job) return addSendJob(r.id, r.scheduled_at);          // job missing => re-add
      const state = await job.getState();
      if (state === 'failed') { await job.remove(); return addSendJob(r.id, r.scheduled_at); }
    }));
  }
  console.log(`[boot] reconciled ${rows.length} pending email(s)`);
}

async function ensureSenders(): Promise<void> {
  if ((await repo.countSenders()) > 0) return;
  for (let i = 1; i <= config.defaultSenders; i++) {
    try {
      const acc = await createEtherealAccount(i === 1 ? 'Oliver Brown' : `Sender ${i}`);
      await repo.insertSender(acc);
      console.log(`[boot] provisioned Ethereal sender ${acc.from_address}`);
    } catch (e) {
      // Offline fallback so the app still boots; sends will surface as failed.
      await repo.insertSender({
        label: `Sender ${i} (offline)`, from_address: `sender${i}@ethereal.local`,
        smtp_host: 'smtp.ethereal.email', smtp_port: 587, smtp_secure: false,
        smtp_user: 'offline', smtp_pass: 'offline',
      });
    }
  }
}

async function ensureDemoUser(): Promise<void> {
  if (!config.allowPasswordLogin) return;
  const existing = await repo.getUserByEmail('demo@reachinbox.io');
  if (!existing) {
    await query(
      `INSERT INTO users (email, name, avatar_url, password_hash) VALUES ($1,$2,$3,$4)`,
      ['demo@reachinbox.io', 'Demo User', null, bcrypt.hashSync(config.demoPassword, 10)],
    );
    console.log('[boot] seeded demo@reachinbox.io');
  }
}

async function main() {
  await migrate();
  await ensureSenders();
  await ensureDemoUser();

  const app = express();
  app.use(cors({ origin: config.frontendUrl, credentials: true }));
  app.use(express.json({ limit: '2mb' }));
  app.use(cookie);

  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.use('/api/auth', authRouter);
  app.use('/api/senders', requireAuth, sendersRouter);
  app.use('/api/campaigns', requireAuth, campaignsRouter);
  app.use('/api/emails', requireAuth, emailsRouter);

  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[http]', err);
    res.status(err.status || 500).json({ error: err.message || 'internal error' });
  });

  const worker = startWorker();
  await reconcile();

  const server = app.listen(config.port, () => console.log(`[api] listening on :${config.port}`));

  const shutdown = async (sig: string) => {
    console.log(`[shutdown] ${sig}`);
    server.close();
    await worker.close();
    await queue.close();
    await pool.end();
    process.exit(0);
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((e) => { console.error(e); process.exit(1); });
