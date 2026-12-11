import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config();

export interface AppConfig {
  port: number;
  nodeEnv: string;
  databasePath: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  adminRegistrationSecret?: string;
  corsOrigin: string;
}

export function loadConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  const nodeEnv = overrides.nodeEnv ?? process.env.NODE_ENV ?? 'development';
  const jwtSecret =
    overrides.jwtSecret ??
    process.env.JWT_SECRET ??
    (nodeEnv === 'production' ? '' : 'dev-only-jwt-secret-change-in-production');

  if (!jwtSecret) {
    throw new Error('JWT_SECRET environment variable is required in production');
  }

  return {
    port: overrides.port ?? Number(process.env.PORT ?? 4000),
    nodeEnv,
    databasePath:
      overrides.databasePath ??
      process.env.DATABASE_PATH ??
      path.resolve(process.cwd(), 'data', 'events.db'),
    jwtSecret,
    jwtExpiresIn: overrides.jwtExpiresIn ?? process.env.JWT_EXPIRES_IN ?? '24h',
    adminRegistrationSecret:
      overrides.adminRegistrationSecret ?? process.env.ADMIN_REGISTRATION_SECRET,
    corsOrigin: overrides.corsOrigin ?? process.env.CORS_ORIGIN ?? '*',
  };
}
