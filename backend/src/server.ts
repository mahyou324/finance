import express from 'express';
import cors from 'cors';
import path from 'path';
import rateLimit from 'express-rate-limit';
import { getDatabase, closeDatabase } from './database';
import legacyRoutes from './routes';
import authRoutes from './routes/auth';
import uploadRoutes from './routes/upload';
import v1CrudRoutes from './routes/v1-crud';
import totpRoutes from './routes/totp';
import emailRoutes from './routes/email';
import webhookRoutes from './routes/webhooks';
import adminRoutes from './routes/admin';

const app = express();
const PORT = parseInt(process.env.FORSA_API_PORT || '9003', 10);

// Security
app.set('trust proxy', 1);
app.use(cors({ origin: ['http://localhost:9002', 'http://127.0.0.1:9002', 'http://localhost:3000', 'file://'] }));
app.use(express.json({ limit: '50mb' }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Trop de requêtes, réessayez plus tard' },
});
app.use('/api/', limiter);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { success: false, error: 'Trop de tentatives de connexion' },
});
app.use('/api/v1/auth/login', authLimiter);
app.use('/api/v1/auth/register', authLimiter);

// API routes
app.use(legacyRoutes);       // Legacy CRUD (session-based)
app.use(authRoutes);         // V1 auth (JWT)
app.use(uploadRoutes);       // V1 upload
app.use(v1CrudRoutes);       // V1 CRUD (JWT + multi-tenant)
app.use(totpRoutes);         // V1 2FA (TOTP)
app.use(emailRoutes);        // V1 Email (SMTP)
app.use(webhookRoutes);      // V1 Webhooks
app.use(adminRoutes);        // V1 Admin

// Serve static frontend in production
const staticDir = path.join(__dirname, '../../out');
app.use(express.static(staticDir));
app.get('*', (_req, res) => {
  res.sendFile(path.join(staticDir, 'index.html'));
});

// Centralized error handler
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[API Error]', err.message);
  res.status(err.status || 500).json({
    success: false,
    error: err.message || 'Erreur interne du serveur',
  });
});

// Startup
function start() {
  try {
    getDatabase();
    console.log('✓ SQLite database ready');
    app.listen(PORT, '127.0.0.1', () => {
      console.log(`✓ Forsa API Server running on http://127.0.0.1:${PORT}`);
    });
  } catch (e) {
    console.error('Failed to start server:', e);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGINT', () => { closeDatabase(); process.exit(0); });
process.on('SIGTERM', () => { closeDatabase(); process.exit(0); });

if (require.main === module) start();

export { app, start };
