import IORedis from 'ioredis';
import { config } from '../config';

/** BullMQ requires maxRetriesPerRequest: null */
export const connection = new IORedis(config.redisUrl, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
});

export const redis = new IORedis(config.redisUrl, { maxRetriesPerRequest: 3 });
