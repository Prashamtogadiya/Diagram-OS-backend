/**
 * Background jobs via BullMQ. Queues need Redis; when it is not
 * configured, `enqueue` falls back to running the job inline so the
 * feature set works in every environment.
 *
 * Current job: `email` — transactional email delivery off the request path.
 */
import { Queue, Worker, type ConnectionOptions } from 'bullmq';
import { redis } from '../config/redis';
import { logger } from '../config/logger';
import { sendEmail } from '../utils/email';

interface EmailJobData {
  to: string;
  subject: string;
  html: string;
}

// BullMQ duplicates the shared ioredis connection internally as needed.
// Cast bridges the nominal type gap between our ioredis and the copy
// nested inside bullmq's node_modules — same runtime interface.
const connection = redis as unknown as ConnectionOptions | null;

const emailQueue = connection ? new Queue<EmailJobData>('email', { connection }) : null;

let emailWorker: Worker<EmailJobData> | null = null;

export const startWorkers = (): void => {
  if (!connection) return;
  emailWorker = new Worker<EmailJobData>(
    'email',
    async (job) => {
      await sendEmail(job.data);
    },
    { connection },
  );
  emailWorker.on('failed', (job, err) => {
    logger.error('Email job failed', { to: job?.data.to, attempt: job?.attemptsMade, error: err.message });
  });
  logger.info('BullMQ workers started');
};

/** Stop accepting jobs and finish in-flight ones (graceful shutdown). */
export const stopWorkers = async (): Promise<void> => {
  try {
    await emailWorker?.close();
    emailWorker = null;
  } catch (err) {
    logger.warn('Worker close failed', { error: (err as Error).message });
  }
};

/**
 * Queue an email when Redis is available; send inline otherwise.
 * Delivery failures are logged but never thrown — a broken mail server
 * must not fail the signup/invite/reset request that triggered it.
 */
export const enqueueEmail = async (data: EmailJobData): Promise<void> => {
  try {
    if (emailQueue) await emailQueue.add('send', data, { attempts: 3, backoff: { type: 'exponential', delay: 2000 } });
    else await sendEmail(data);
  } catch (err) {
    logger.error('Failed to queue/send email', { to: data.to, subject: data.subject, error: (err as Error).message });
  }
};
