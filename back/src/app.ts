import 'express-async-errors';
import express, { type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { router } from './routes';
import { corsOrigins } from './config/env';

export function createApp() {
  const app = express();

  app.set('trust proxy', true);
  app.use(helmet());
  app.use(cors({ origin: corsOrigins.length ? corsOrigins : true, credentials: true }));
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(morgan('dev'));

  app.get('/healthz', (_req: Request, res: Response) => res.json({ ok: true }));
  app.use('/api', router);

  // Error handler (handles async errors too because of express-async-errors)
  app.use((err: any, _req: any, res: any, _next: any) => {
    if (err?.name === 'ZodError') {
      return res.status(400).json({ message: 'Validation error', issues: err.issues });
    }
    const message = err?.message || 'Server error';
    const status = err?.status || 500;
    if (status >= 500) console.error(err);
    res.status(status).json({ message });
  });

  return app;
}
