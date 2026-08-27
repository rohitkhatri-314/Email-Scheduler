import { redis } from '../queue/connection';

const HOUR_MS = 3_600_000;

/**
 * Atomic, Redis-backed hourly token counters, safe across any number of worker
 * instances. Two windows are checked in ONE Lua script (atomic):
 *   1) per-sender hard cap   (env MAX_EMAILS_PER_HOUR_PER_SENDER)
 *   2) per-campaign cap      (UI "Hourly Limit", falls back to env default)
 * If either is exhausted nothing is incremented and the caller must delay the
 * job into the next clock-hour window.
 */
const ACQUIRE_SCRIPT = `
local sKey, cKey = KEYS[1], KEYS[2]
local sLim, cLim, ttl = tonumber(ARGV[1]), tonumber(ARGV[2]), tonumber(ARGV[3])
local s = tonumber(redis.call('GET', sKey) or '0')
local c = tonumber(redis.call('GET', cKey) or '0')
if s >= sLim or c >= cLim then return 0 end
redis.call('INCR', sKey)
redis.call('INCR', cKey)
if s == 0 then redis.call('EXPIRE', sKey, ttl) end
if c == 0 then redis.call('EXPIRE', cKey, ttl) end
return 1
`;

export const windowIndex = (now = Date.now()) => Math.floor(now / HOUR_MS);
export const nextWindowStartMs = (now = Date.now()) => (windowIndex(now) + 1) * HOUR_MS;

export async function tryAcquireHourlySlot(
  senderId: string,
  campaignId: string,
  senderLimit: number,
  campaignLimit: number,
): Promise<boolean> {
  const w = windowIndex();
  const ok = await redis.eval(
    ACQUIRE_SCRIPT, 2,
    `rl:h:sender:${senderId}:${w}`,
    `rl:h:campaign:${campaignId}:${w}`,
    senderLimit, campaignLimit, 7200,
  );
  return Number(ok) === 1;
}
