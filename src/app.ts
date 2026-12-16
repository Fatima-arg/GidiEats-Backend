import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'path';
import { env } from './config/env';
import { dbPublicHint, lastDbError, pingDatabase } from './config/database';
import routes from './routes';
import { errorHandler, notFoundHandler } from './middlewares/error';

const healthHandler = async (_req: Request, res: Response) => {
  const dbOk = await pingDatabase();
  const hint = dbPublicHint();
  res.status(dbOk ? 200 : 503).json({
    success: dbOk,
    name: 'GidiEats API',
    time: new Date().toISOString(),
    db: dbOk ? 'ok' : 'error',
    gateway: 'FLUTTERWAVE',
    dbTarget: `${hint.host}:${hint.port}/${hint.name}`,
    dbSsl: hint.ssl,
    dbError: dbOk ? null : lastDbError,
    hint: !dbOk && hint.looksLocal
      ? 'Render is using localhost MySQL. Set DATABASE_URL (or DB_HOST/DB_PORT/DB_USER/DB_PASSWORD/DB_SSL=true) to your Aiven cloud database in the Render Environment tab.'
      : !dbOk && (lastDbError || '').includes('ENOTFOUND')
        ? 'This Aiven hostname does not exist in DNS (service deleted, renamed, or a typo). In the Aiven console copy the current Host from Overview → Connection information and update DATABASE_URL / DB_HOST on Render.'
        : !dbOk
          ? 'If this is Aiven, allow 0.0.0.0/0 in Allowed IPs and set DB_SSL=true.'
          : undefined
  });
};

export const createApp = (): Express => {
  const app = express();

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: true,
      credentials: true
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));

  // Serve uploaded images
  app.use('/uploads', express.static(path.resolve(process.cwd(), env.uploadDir)));

  // Render free-tier wake + uptime checks (root and /api)
  app.get('/health', healthHandler);
  app.get('/api/health', healthHandler);

  app.use('/api', routes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};