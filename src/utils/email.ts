/**
 * Email delivery. Uses SMTP when configured; otherwise logs the message
 * so local development works without a mail provider.
 */
import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env';
import { logger } from '../config/logger';

const transporter: Transporter | null = env.smtp.enabled
  ? nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.port === 465,
      auth: { user: env.smtp.user, pass: env.smtp.pass },
    })
  : null;

if (transporter) {
  // Catches bad host/auth at boot instead of on the first real invite —
  // createTransport() never validates the connection by itself.
  transporter
    .verify()
    .then(() => logger.info(`SMTP ready (${env.smtp.host}:${env.smtp.port}, from=${env.smtp.from})`))
    .catch((err: Error) => logger.error('SMTP verification failed — emails will not send', { error: err.message }));
} else {
  logger.warn('SMTP not configured — emails are logged to console, not delivered');
}

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
}

export const sendEmail = async ({ to, subject, html }: EmailOptions): Promise<void> => {
  if (!transporter) {
    logger.info(`[email:dev] to=${to} subject="${subject}"`, { html });
    return;
  }
  try {
    const info = await transporter.sendMail({ from: env.smtp.from, to, subject, html });
    logger.info('Email sent', { to, subject, messageId: info.messageId });
  } catch (err) {
    // Surfaced so callers can decide whether a failed send should block
    // the request — logged here first since this is the one place we
    // know the actual SMTP response.
    logger.error('Email send failed', { to, subject, error: (err as Error).message });
    throw err;
  }
};

/** Minimal branded template shared by all transactional emails. */
export const emailTemplate = (title: string, body: string, ctaUrl: string, ctaLabel: string): string => `
  <div style="font-family:Inter,system-ui,sans-serif;max-width:480px;margin:0 auto;padding:32px">
    <h2 style="color:#111">${title}</h2>
    <p style="color:#444;line-height:1.6">${body}</p>
    <a href="${ctaUrl}" style="display:inline-block;margin-top:16px;padding:10px 20px;background:#111;color:#fff;border-radius:8px;text-decoration:none">${ctaLabel}</a>
    <p style="color:#999;font-size:12px;margin-top:24px">If you didn't request this, ignore this email.</p>
  </div>`;
