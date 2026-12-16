import { Sequelize } from 'sequelize';
import { env } from './env';

const database = process.env.NODE_ENV === 'test' ? 'gidieats_test' : env.db.name;

const sslDialectOptions = env.db.ssl
  ? {
      ssl: {
        // Aiven / cloud MySQL require TLS; their CA is not always in the image trust store.
        rejectUnauthorized: false
      }
    }
  : {};

export const sequelize = new Sequelize(database, env.db.user, env.db.password, {
  host: env.db.host,
  port: env.db.port,
  dialect: env.db.dialect,
  logging: env.db.logging ? (msg: string) => console.log(msg) : false,
  dialectOptions: sslDialectOptions,
  define: {
    underscored: true,
    timestamps: true
  },
  pool: {
    max: 5,
    min: 0,
    acquire: 30000,
    idle: 10000
  },
  timezone: '+00:00'
});

export let lastDbError: string | null = null;

export const dbPublicHint = () => ({
  host: env.db.host,
  port: env.db.port,
  name: env.db.name,
  user: env.db.user,
  ssl: env.db.ssl,
  looksLocal: ['127.0.0.1', 'localhost', '::1'].includes(env.db.host)
});

export const testConnection = async (): Promise<void> => {
  await sequelize.authenticate();
  lastDbError = null;
};

export const pingDatabase = async (): Promise<boolean> => {
  try {
    await sequelize.query('SELECT 1');
    lastDbError = null;
    return true;
  } catch (err) {
    lastDbError = err instanceof Error ? err.message : String(err);
    try {
      await sequelize.authenticate();
      await sequelize.query('SELECT 1');
      lastDbError = null;
      return true;
    } catch (retryErr) {
      lastDbError = retryErr instanceof Error ? retryErr.message : String(retryErr);
      return false;
    }
  }
};
