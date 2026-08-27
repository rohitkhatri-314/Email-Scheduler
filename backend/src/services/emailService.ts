import nodemailer, { Transporter } from 'nodemailer';
import type { EmailFull } from '../db/repo';

const transports = new Map<string, Transporter>();

function transportFor(email: EmailFull): Transporter {
  let t = transports.get(email.sender_id);
  if (!t) {
    t = nodemailer.createTransport({
      host: email.smtp_host,
      port: email.smtp_port,
      secure: email.smtp_secure,
      auth: { user: email.smtp_user, pass: email.smtp_pass },
    });
    transports.set(email.sender_id, t);
  }
  return t;
}

export async function sendEmail(email: EmailFull): Promise<{ messageId: string; previewUrl: string | null }> {
  const info = await transportFor(email).sendMail({
    from: `"${email.label}" <${email.from_address}>`,
    to: email.recipient,
    subject: email.subject,
    html: email.body_html,
  });
  const preview = nodemailer.getTestMessageUrl(info);
  return { messageId: info.messageId || '', previewUrl: typeof preview === 'string' ? preview : null };
}

/** Provision Ethereal accounts (multiple senders). Persisted in DB so restarts reuse them. */
export async function createEtherealAccount(label: string) {
  const account = await nodemailer.createTestAccount();
  return {
    label,
    from_address: account.user,
    smtp_host: account.smtp.host,
    smtp_port: account.smtp.port,
    smtp_secure: account.smtp.secure,
    smtp_user: account.user,
    smtp_pass: account.pass,
  };
}
