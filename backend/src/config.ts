import dotenv from 'dotenv';
dotenv.config();

const num = (v: string | undefined, d: number): number => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : d;
};

export const config = {
  port: num(process.env.PORT, 4000),
  databaseUrl: process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/reachinbox',
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',

  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  backendPublicUrl: process.env.BACKEND_PUBLIC_URL || 'http://localhost:4000',
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  allowPasswordLogin: process.env.ALLOW_PASSWORD_LOGIN === 'true',
  demoPassword: process.env.DEMO_PASSWORD || 'demo1234',
  cookieName: 'ri_token',

  workerConcurrency: num(process.env.WORKER_CONCURRENCY, 5),
  minSendDelayMs: num(process.env.MIN_SEND_DELAY_MS, 2000),
  maxEmailsPerHourPerSender: num(process.env.MAX_EMAILS_PER_HOUR_PER_SENDER, 200),
  defaultCampaignHourlyLimit: num(process.env.DEFAULT_CAMPAIGN_HOURLY_LIMIT, 100),
  maxAttempts: num(process.env.MAX_ATTEMPTS, 5),
  defaultSenders: num(process.env.DEFAULT_SENDERS, 2),
};
