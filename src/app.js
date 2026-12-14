import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { initDatabase } from './config/db.js';
import { UPLOADS_DIR } from './middlewares/upload.middleware.js';
import authRoutes from './routes/auth.routes.js';
import postsRoutes from './routes/posts.routes.js';
import adminRoutes from './routes/admin.routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');

initDatabase();

const app = express();

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(UPLOADS_DIR));
app.use(express.static(PUBLIC_DIR));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api', postsRoutes);
app.use('/api/admin', adminRoutes);

// Bắt lỗi Multer / lỗi chung
app.use((err, _req, res, _next) => {
  if (err.name === 'MulterError') return res.status(400).json({ error: `Lỗi tải ảnh: ${err.message}` });
  if (err.status && err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error('[Server Error]', err);
  res.status(500).json({ error: 'Lỗi máy chủ' });
});

export default app;
