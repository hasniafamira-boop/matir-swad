import 'dotenv/config';
import path from 'path';
import { fileURLToPath } from 'url';
import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));
import { initDatabase, isMongoMode } from './server/db/repository.ts';
import authRoutes from './server/routes/authRoutes.ts';
import catalogRoutes from './server/routes/catalogRoutes.ts';
import commerceRoutes from './server/routes/commerceRoutes.ts';
import adminRoutes, { resolveUploadDir } from './server/routes/adminRoutes.ts';
import { containsNoSqlOperators } from './server/utils/validators.ts';

async function startServer() {
  const dbInfo = await initDatabase();
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);

  app.use(
    cors({
      origin: true,
      credentials: true,
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // Block NoSQL operator injection patterns globally
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    if (containsNoSqlOperators(req.body) || containsNoSqlOperators(req.query)) {
      return res.status(400).json({ error: 'Invalid characters in request payload.' });
    }
    next();
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts. Please try again in a few minutes.' },
  });

  const apiLimiter = rateLimit({
    windowMs: 5 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.use('/api', apiLimiter);
  app.use('/api/auth', authLimiter);

  // Serve uploaded product/banner media safely
  app.use('/uploads', express.static(resolveUploadDir()));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      database: dbInfo.mode,
      mongoConnected: isMongoMode(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/store', catalogRoutes);
  app.use('/api', catalogRoutes);
  app.use('/api', commerceRoutes);
  app.use('/api/admin', adminRoutes);

  // Unknown API route returns JSON 404 (never HTML)
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Centralized API error handler
  app.use('/api', (err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('API Error:', err.message);
    res.status(400).json({ error: err.message || 'An unexpected error occurred.' });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.join(ROOT_DIR, 'dist');
    const publicDir = path.join(ROOT_DIR, 'public');
    app.use(express.static(distDir));
    app.use(express.static(publicDir));
    app.get('*', (req, res) => {
      if (
        req.path.startsWith('/assets/') ||
        req.path.startsWith('/uploads/') ||
        /\.(jpg|jpeg|png|webp|gif|svg|ico|css|js|map)$/i.test(req.path)
      ) {
        return res.status(404).end();
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Matir Swad server listening on http://0.0.0.0:${PORT} (${dbInfo.mode})`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
