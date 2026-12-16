import { createApp } from './app';
import { env } from './config/env';
import { testConnection, sequelize } from './config/database';

const connectDatabase = async () => {
  const delays = [0, 2000, 4000, 8000, 15000, 20000];
  let lastError: unknown;
  for (const delay of delays) {
    if (delay) await new Promise((r) => setTimeout(r, delay));
    try {
      await testConnection();
      console.log(`✓ Database connection established successfully (${env.db.host}:${env.db.port}/${env.db.name})`);
      if (env.db.ssl) {
        console.log('✓ SSL mode enabled for secure cloud database transport');
      }

      try {
        const [tables]: unknown[] = await sequelize.query("SHOW TABLES LIKE 'users'");
        if (!Array.isArray(tables) || tables.length === 0) {
          console.log('⚡ Initializing database schema on cloud database...');
          await import('./models');
          await sequelize.sync({ alter: false });
          console.log('✓ Tables synced successfully.');
        }
      } catch (syncErr) {
        console.warn('Note: Schema check notice:', syncErr);
      }
      return true;
    } catch (err) {
      lastError = err;
      console.error('✗ Database not ready yet, retrying…', err instanceof Error ? err.message : err);
    }
  }
  console.error('✗ Failed to connect to database after retries:', lastError);
  console.error(`  Target: ${env.db.host}:${env.db.port}/${env.db.name} (SSL: ${env.db.ssl ? 'ON' : 'OFF'})`);
  return false;
};

const start = async () => {
  const app = createApp();
  // Bind PORT immediately so Render does not kill the free instance during DB/cold start.
  app.listen(env.port, '0.0.0.0', () => {
    console.log(`✓ GidiEats API running on http://0.0.0.0:${env.port}`);
    console.log(`  Environment: ${env.nodeEnv}`);
    console.log(`  Client origin: ${env.clientUrl}`);
  });

  await connectDatabase();
};

start().catch((err) => {
  console.error('✗ Fatal startup error:', err);
});
