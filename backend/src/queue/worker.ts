import { Worker, Job, DelayedError } from 'bullmq';
import { connection } from './connection';
import { EMAIL_QUEUE } from './queue';
import { config } from '../config';
import * as repo from '../db/repo';
import * as rateLimiter from '../services/rateLimiter';
import { sendEmail } from '../services/emailService';

async function processor(job: Job<{ emailId: string }>, token?: string): Promise<void> {
  const { emailId } = job.data;

  const email = await repo.getEmailFull(emailId);
  if (!email) return;                                   // row deleted
  if (email.status === 'sent' || email.status === 'failed') return; // idempotency guard

  // Optimistic claim — only ONE worker can flip scheduled -> sending.
  const claimed = await repo.claimEmail(emailId);
  if (!claimed) return;

  // ---- Hourly rate limit (Redis-backed, multi-instance safe) ----
  const ok = await rateLimiter.tryAcquireHourlySlot(
    email.sender_id,
    email.campaign_id,
    config.maxEmailsPerHourPerSender,
    email.hourly_limit ?? config.defaultCampaignHourlyLimit,
  );

  if (!ok) {
    // Do NOT fail/drop: push into the next hour window, preserving order via seq jitter.
    const runAt = rateLimiter.nextWindowStartMs() + (email.seq % 1800) * config.minSendDelayMs;
    await repo.reschedule(emailId, new Date(runAt));
    if (token) {
      await job.moveToDelayed(runAt, token);
      throw new DelayedError();                          // job sleeps until window opens
    }
    return;
  }

  // ---- Send via Ethereal ----
  const result = await sendEmail(email);                 // throws => BullMQ retry/backoff
  await repo.markSent(emailId, result.messageId, result.previewUrl);
}

export function startWorker(): Worker {
  const worker = new Worker(EMAIL_QUEUE, processor, {
    connection,
    concurrency: config.workerConcurrency,
  });

  worker.on('failed', async (job, err) => {
    if (!job || !job.data?.emailId) return;
    const emailId = (job.data as { emailId: string }).emailId;
    const final = job.attemptsMade >= (job.opts.attempts ?? 1);
    if (final) await repo.markFailed(emailId, err.message);
    else await repo.releaseClaim(emailId, err.message, job.attemptsMade);
  });

  worker.on('error', (err) => console.error('[worker] redis error', err));
  return worker;
}
