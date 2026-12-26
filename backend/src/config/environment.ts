function requireEnv(name: string): string {
  const value = process.env[name];

  if (!value) {
    throw new Error(
      `Missing required environment variable: ${name}`
    );
  }

  return value;
}

function requirePort(name: string): number {
  const port = Number(requireEnv(name));

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid port: ${name}`);
  }

  return port;
}

export const environment = {
  app: {
    env: requireEnv('APP_ENV')
  },

  database: {
    host: requireEnv('DB_HOST'),
    port: requirePort('DB_PORT'),
    name: requireEnv('DB_NAME'),
    user: requireEnv('DB_USER'),
    password: requireEnv('DB_PASSWORD')
  },

  aws: {
    region: process.env.AWS_REGION,
    mediaBucket: process.env.MEDIA_BUCKET
  },

  redis: {
    host: process.env.REDIS_HOST,
    port: Number(process.env.REDIS_PORT ?? 6379),
    password: process.env.REDIS_PASSWORD
  }
};