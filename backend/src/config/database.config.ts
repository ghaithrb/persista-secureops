import { registerAs } from '@nestjs/config';
import { PoolConfig } from 'pg';

export default registerAs('database', (): PoolConfig => {
  const port = Number(process.env.DB_PORT || 5433);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('DB_PORT must be an integer between 1 and 65535');
  }

  return {
    host: process.env.DB_HOST || 'localhost',
    port,
    database: process.env.DB_NAME || 'persista_secureops',
    user: process.env.DB_USER || 'secureops_user',
    password: process.env.DB_PASSWORD,
    connectionTimeoutMillis: 5000,
  };
});
