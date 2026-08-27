export interface User { id: string; name: string; email: string; avatarUrl: string | null; }
export interface Sender { id: string; label: string; fromAddress: string; }
export type EmailStatus = 'scheduled' | 'sending' | 'sent' | 'failed';

export interface EmailRow {
  id: string;
  recipient: string;
  subject: string;
  status: EmailStatus;
  scheduledAt: string;
  sentAt: string | null;
  previewUrl: string | null;
  error: string | null;
  bodyPreview: string;
}

export interface Stats { scheduled: number; sent: number; }

export interface SchedulePayload {
  senderId: string;
  recipients: string[];
  subject: string;
  bodyHtml: string;
  startAt: string;
  delaySeconds: number;
  hourlyLimit: number | null;
}
