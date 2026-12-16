import { Request, Response, NextFunction } from 'express';
import { ApiError } from '../utils/ApiError';
import { dbPublicHint, lastDbError } from '../config/database';

const connectionCodes = new Set([
  'ENOTFOUND',
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'EAI_AGAIN',
  'PROTOCOL_CONNECTION_LOST',
  'ER_ACCESS_DENIED_ERROR',
  'ER_BAD_DB_ERROR',
  'ER_NO_SUCH_TABLE'
]);

const sequelizeCode = (err: Error) => {
  const e = err as Error & { parent?: { code?: string }; original?: { code?: string }; code?: string };
  return e.parent?.code || e.original?.code || e.code || '';
};

export const errorHandler = (
  err: unknown,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction
) => {
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      code: err.code,
      details: err.details
    });
  }

  if (err instanceof Error) {
    const dbError = err as unknown as { parent?: { code?: string } };
    if (dbError?.parent?.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        success: false,
        message: 'A record with the same unique value already exists',
        code: 'DUPLICATE'
      });
    }

    const code = sequelizeCode(err);
    if (connectionCodes.has(code) || /ENOTFOUND|ECONNREFUSED|connect/i.test(err.message)) {
      const hint = dbPublicHint();
      return res.status(503).json({
        success: false,
        message: 'Database is not reachable. The API is up, but MySQL on Aiven is not.',
        code: 'DB_UNAVAILABLE',
        dbTarget: `${hint.host}:${hint.port}/${hint.name}`,
        dbError: lastDbError || err.message
      });
    }

    console.error('[ERROR]', req.method, req.originalUrl, err);
    return res.status(500).json({
      success: false,
      message: 'An unexpected server error occurred',
      code: 'INTERNAL',
      error: err.message
    });
  }

  return res.status(500).json({ success: false, message: 'Unknown error', code: 'INTERNAL' });
};

export const notFoundHandler = (req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
    code: 'ROUTE_NOT_FOUND'
  });
};