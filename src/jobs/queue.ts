/**
 * Background jobs via BullMQ. Queues need Redis; when it is not
 * configured, `enqueue` falls back to running the job inline so the
 * feature set works in every environment.
 *
 * Current job: `email` — transactional email delivery off the request path.
 */
import { Queue, Worker } from 'bullmq';
import { redis } from '../config/redis';
import { logger } from '../config/logger';
import { sendEmail } from '../utils/email';

interface EmailJobData {
  to: string;
  subject: string;
  html: string;
}

// BullMQ duplicates the shared ioredis connection internally as needed.
const connection = redis;

const emailQueue = connection ? new Queue<EmailJobData>('email', { connection }) : null;

export const startWorkers = (): void => {
  if (!connection) return;
  new Worker<EmailJobData>(
    'email',
    async (job) => {
      await sendEmail(job.data);
    },
    { connection },
  );
  logger.info('BullMQ workers started');
};

/** Queue an email when Redis is available; send inline otherwise. */
export const enqueueEmail = async (data: EmailJobData): Promise<void> => {
  if (emailQueue) await emailQueue.add('send', data, { attempts: 3, backoff: { type: 'exponential', delay: 2000 } });
  else await sendEmail(data);
};
