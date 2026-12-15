import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'path';
import { env } from './config/env';
import { sequelize } from './config/database';
import routes from './routes';
import { errorHandler, notFoundHandler } from './middlewares/error';

const healthHandler = async (_req: Request, res: Response) => {
  let db: 'ok' | 'error' = 'ok';
  try {
    await sequelize.query('SELECT 1');
  } catch {
    db = 'error';
  }
  res.status(db === 'ok' ? 200 : 503).json({
    success: db === 'ok',
    name: 'GidiEats API',
    time: new Date().toISOString(),
    db,
    gateway: 'FLUTTERWAVE'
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