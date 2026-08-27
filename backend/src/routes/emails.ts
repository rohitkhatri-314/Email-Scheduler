import { Router } from 'express';
import * as repo from '../db/repo';

export const emailsRouter = Router();

const stripHtml = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140);

emailsRouter.get('/', async (req, res, next) => {
  try {
    const view = req.query.view === 'sent' ? 'sent' : 'scheduled';
    const rows = await repo.listEmails(view as repo.View, String(req.query.q || ''));
    res.json({
      emails: rows.map((r) => ({
        id: r.id,
        recipient: r.recipient,
        subject: r.subject,
        status: r.status,
        scheduledAt: r.scheduled_at,
        sentAt: r.sent_at,
        previewUrl: r.preview_url,
        error: r.error,
        bodyPreview: stripHtml(r.body_html),
      })),
    });
  } catch (e) { next(e); }
});

emailsRouter.get('/stats', async (_req, res, next) => {
  try { res.json(await repo.getStats()); } catch (e) { next(e); }
});
