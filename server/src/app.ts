import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { checkDatabaseConnection } from './db/pool.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { authRouter } from './routes/auth.routes.js';
import { docsRouter } from './routes/docs.routes.js';
import { readingsRouter } from './routes/readings.routes.js';
import { reportsRouter } from './routes/reports.routes.js';
import { getTodayDateString } from './utils/date.js';

export function createApp() {
  const app = express();

  // Trust Vercel's reverse proxy so express-rate-limit keys on the real client IP
  if (process.env.VERCEL || env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
  }
  app.disable('x-powered-by');
  app.use(
    helmet({
      // Allow Swagger UI inline scripts when visiting /api/docs
      contentSecurityPolicy: false,
    }),
  );

  const allowedOrigins = env.CLIENT_ORIGIN.split(',').map((o) => o.trim());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
    }),
  );

  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.get('/api/health', async (_req, res) => {
    const dbOk = await checkDatabaseConnection();
    res.status(dbOk ? 200 : 503).json({
      status: dbOk ? 'ok' : 'degraded',
      database: dbOk ? 'connected' : 'disconnected',
      timezone: env.APP_TIMEZONE,
      today: getTodayDateString(env.APP_TIMEZONE),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/readings', readingsRouter);
  app.use('/api/reports', reportsRouter);
  app.use('/api', docsRouter);

  app.use('/api/*', notFoundHandler);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
