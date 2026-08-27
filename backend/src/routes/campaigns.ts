import { Router } from 'express';
import { config } from '../config';
import * as repo from '../db/repo';
import { addSendJob } from '../queue/queue';
import { AuthRequest } from '../middleware/auth';

export const campaignsRouter = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

campaignsRouter.post('/', async (req: AuthRequest, res, next) => {
  try {
    const { senderId, recipients, subject, bodyHtml, startAt, delaySeconds, hourlyLimit } = req.body || {};

    if (!senderId) return res.status(400).json({ error: 'senderId is required' });
    if (!subject || !String(subject).trim()) return res.status(400).json({ error: 'subject is required' });
    const list: string[] = Array.from(new Set((Array.isArray(recipients) ? recipients : []).map((r: any) => String(r).trim().toLowerCase()).filter((r: string) => EMAIL_RE.test(r))));
    if (list.length === 0) return res.status(400).json({ error: 'at least one valid recipient email is required' });
    if (list.length > 5000) return res.status(400).json({ error: 'max 5000 recipients per campaign' });

    const idempotencyKey = (req.headers['idempotency-key'] as string) || null;
    if (idempotencyKey) {
      const existing = await repo.findCampaignByIdempotencyKey(idempotencyKey);
      if (existing) return res.status(200).json({ campaignId: existing.id, total: existing.total, deduplicated: true });
    }

    const start = startAt && !Number.isNaN(new Date(startAt).getTime()) ? new Date(startAt) : new Date();
    const delayMs = Math.max(0, Number(delaySeconds) || 0) * 1000;
    const limit = hourlyLimit != null && Number(hourlyLimit) > 0 ? Math.floor(Number(hourlyLimit)) : null;

    const { campaignId, emails } = await repo.createCampaign({
      userId: req.user?.id ?? null,
      senderId: String(senderId),
      subject: String(subject),
      bodyHtml: String(bodyHtml || '<p></p>'),
      startAt: start,
      delayMs,
      hourlyLimit: limit,
      recipients: list,
      idempotencyKey,
    });

    // Enqueue BullMQ delayed jobs AFTER commit. Deterministic jobIds => re-running
    // this code (crash/restart) can never duplicate a job.
    for (const e of emails) await addSendJob(e.id, e.scheduledAt);

    res.status(201).json({ campaignId, total: emails.length, firstRunAt: emails[0]?.scheduledAt });
  } catch (e: any) {
    if (e?.code === '23505' && e?.constraint?.includes('idempotency')) {
      const key = (req.headers['idempotency-key'] as string);
      const existing = await repo.findCampaignByIdempotencyKey(key);
      if (existing) return res.json({ campaignId: existing.id, total: existing.total, deduplicated: true });
    }
    next(e);
  }
});
