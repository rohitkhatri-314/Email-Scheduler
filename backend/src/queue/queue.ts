import { Queue } from 'bullmq';
import { connection } from './connection';
import { config } from '../config';

export const EMAIL_QUEUE = 'email-send';

/**
 * Global limiter: at most 1 job started per MIN_SEND_DELAY_MS across ALL worker
 * instances (BullMQ coordinates this in Redis). This enforces the "minimum delay
 * between individual email sends" provider-throttle rule.
 */
export const queue = new Queue(EMAIL_QUEUE, {
  connection,
  limiter: { max: 1, duration: config.minSendDelayMs },
  defaultJobOptions: {
    attempts: config.maxAttempts,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: 1000,
    removeOnFail: 5000,
  },
});

export const jobIdFor = (emailId: string) => `email-${emailId}`;

export async function addSendJob(emailId: string, runAt: Date): Promise<void> {
  await queue.add('send', { emailId }, {
    jobId: jobIdFor(emailId),           // deterministic => no duplicates on re-add
    delay: Math.max(0, runAt.getTime() - Date.now()),
  });
}
