import 'dotenv/config';
import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import cors from 'cors';
import { ZodError } from 'zod';
import { router } from './routes/index.js';
import { UPLOADS_DIR } from './utils/upload.js';

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN.split(',') : true,
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }));

app.use('/api', router);

// Serve built React frontend in production (single-service deploy on Render/Docker)
const CLIENT_DIST = path.resolve(process.cwd(), '../client/dist');
if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
    res.sendFile(path.join(CLIENT_DIST, 'index.html'));
  });
}

// Centralized error handler
app.use((err, _req, res, _next) => {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: err.errors[0]?.message || 'Dữ liệu đầu vào không hợp lệ',
      details: err.errors,
    });
  }
  if (err.name === 'MulterError') {
    return res.status(400).json({ error: `Lỗi tải ảnh: ${err.message}` });
  }
  console.error('[API Error]', err);
  res.status(err.status || 500).json({ error: err.message || 'Lỗi hệ thống máy chủ' });
});

app.listen(PORT, () => {
  console.log(`Animal Rescue API running on http://localhost:${PORT}`);
});
