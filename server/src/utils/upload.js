import path from 'node:path';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import multer from 'multer';
import sharp from 'sharp';

export const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

export const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 4 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIMES.has(file.mimetype)) return cb(null, true);
    cb(new Error('Chỉ hỗ trợ định dạng ảnh JPG, PNG, WEBP, GIF'));
  },
});

export async function compressAndSaveImages(files = []) {
  if (!files || files.length === 0) return [];
  await fs.mkdir(UPLOADS_DIR, { recursive: true });

  const savedUrls = [];
  for (const file of files) {
    const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.webp`;
    const filepath = path.join(UPLOADS_DIR, filename);

    await sharp(file.buffer)
      .rotate()
      .resize({ width: 1280, withoutEnlargement: true })
      .webp({ quality: 80 })
      .toFile(filepath);

    savedUrls.push(`/uploads/${filename}`);
  }
  return savedUrls;
}

export async function deleteUploadedFiles(urls = []) {
  for (const url of urls) {
    if (!url || !url.startsWith('/uploads/')) continue;
    const filename = path.basename(url);
    const filepath = path.join(UPLOADS_DIR, filename);
    await fs.unlink(filepath).catch(() => {});
  }
}
