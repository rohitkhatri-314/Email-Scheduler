import { Router } from 'express';
import * as repo from '../db/repo';

export const sendersRouter = Router();

sendersRouter.get('/', async (_req, res, next) => {
  try {
    const senders = await repo.listSenders();
    res.json({ senders: senders.map((s) => ({ id: s.id, label: s.label, fromAddress: s.from_address })) });
  } catch (e) { next(e); }
});
