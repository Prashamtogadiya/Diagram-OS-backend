/**
 * Centralized, validated environment configuration.
 * Every env read in the app goes through this module — never `process.env` directly.
 */
import dotenv from 'dotenv';

dotenv.config();

/** Read a required variable; throw at boot rather than fail at runtime. */
const required = (key: string): string => {
  const value = process.env[key];
  if (!value) throw new Error(`Missing required environment variable: ${key}`);
  return value;
};

/** Read an optional variable, empty string treated as absent. */
const optional = (key: string, fallback = ''): string => process.env[key] || fallback;

/** Read a numeric variable; throw at boot on garbage instead of running with NaN. */
const numeric = (key: string, fallback: number): number => {
  const raw = process.env[key];
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value)) throw new Error(`Environment variable ${key} must be a number, got "${raw}"`);
  return value;
};

export const env = {
  nodeEnv: optional('NODE_ENV', 'development'),
  isProduction: optional('NODE_ENV') === 'production',
  port: numeric('PORT', 5000),
  clientUrl: optional('CLIENT_URL', 'http://localhost:5173'),

  mongoUri: optional('MONGODB_URI', 'mongodb://127.0.0.1:27017/elemenz'),
  redisUrl: optional('REDIS_URL'),

  jwt: {
    accessSecret: required('JWT_ACCESS_SECRET'),
    refreshSecret: required('JWT_REFRESH_SECRET'),
    accessExpires: optional('JWT_ACCESS_EXPIRES', '15m'),
    refreshExpires: optional('JWT_REFRESH_EXPIRES', '7d'),
  },

  googleDrive: {
    // OAuth2 (user account) flow — client credentials + a long-lived
    // refresh token minted once via the OAuth playground / consent screen.
    clientId: optional('GOOGLE_DRIVE_CLIENT_ID'),
    clientSecret: optional('GOOGLE_DRIVE_CLIENT_SECRET'),
    refreshToken: optional('GOOGLE_DRIVE_REFRESH_TOKEN'),
    redirectUri: optional('GOOGLE_DRIVE_REDIRECT_URI', 'https://developers.google.com/oauthplayground'),
    folderId: optional('GOOGLE_DRIVE_FOLDER_ID'),
    get enabled(): boolean {
      return Boolean(this.clientId && this.clientSecret && this.refreshToken);
    },
  },

  smtp: {
    host: optional('SMTP_HOST'),
    port: numeric('SMTP_PORT', 587),
    user: optional('SMTP_USER'),
    pass: optional('SMTP_PASS'),
    from: optional('EMAIL_FROM', 'Elemenz <no-reply@elemenz.dev>'),
    get enabled(): boolean {
      return Boolean(this.host && this.user);
    },
  },

  oauth: {
    google: {
      clientId: optional('GOOGLE_CLIENT_ID'),
      clientSecret: optional('GOOGLE_CLIENT_SECRET'),
    },
    github: {
      clientId: optional('GITHUB_CLIENT_ID'),
      clientSecret: optional('GITHUB_CLIENT_SECRET'),
    },
  },
} as const;
