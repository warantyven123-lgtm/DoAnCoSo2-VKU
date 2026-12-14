import crypto from 'node:crypto';
import { JWT_SECRET } from '../middlewares/auth.middleware.js';

export function parseId(raw) {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// Tính khoảng cách Haversine (km) giữa 2 tọa độ GPS
export function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Cơ chế Geo-Blurring (HMAC-SHA256): làm mờ tọa độ ~220-350m cho ca nhạy cảm
export function canSeeExactLocation(post, viewer) {
  if (!post.is_sensitive) return true;
  if (!viewer) return false;
  if (viewer.role === 'admin') return true;
  if (viewer.role === 'volunteer' && viewer.is_verified) return true;
  if (viewer.id === post.reporter_id) return true;
  return false;
}

export function formatPostForViewer(post, viewer) {
  if (canSeeExactLocation(post, viewer)) {
    return { ...post, is_blurred: false };
  }
  const hash = crypto.createHmac('sha256', JWT_SECRET).update(`blur:${post.id}`).digest();
  const angle = (hash.readUInt16BE(0) / 65535) * 2 * Math.PI;
  const radiusDeg = 0.002 + (hash.readUInt16BE(2) / 65535) * 0.0012;
  return {
    ...post,
    latitude: Number((post.latitude + Math.cos(angle) * radiusDeg).toFixed(5)),
    longitude: Number((post.longitude + Math.sin(angle) * radiusDeg).toFixed(5)),
    address: `Khu vực ${post.district}, Đà Nẵng (đã làm mờ tọa độ bảo vệ)`,
    contact_phone: null,
    is_blurred: true,
  };
}

// Format ngày theo múi giờ Việt Nam (UTC+7)
const VN_DATE_FMT = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
export function toVietnamDateKey(dateInput) {
  return VN_DATE_FMT.format(new Date(dateInput));
}
