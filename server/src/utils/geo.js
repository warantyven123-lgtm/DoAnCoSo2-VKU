import crypto from 'node:crypto';
import { JWT_SECRET } from '../middleware/auth.js';

const EARTH_RADIUS_KM = 6371;

export function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// HMAC-SHA256 keyed deterministic ~220-350m offset: stable on refresh, irreversible without server secret
export function blurCoordinates(lat, lng, seedId = 1) {
  const hash = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`geo-blur:${seedId}`)
    .digest();
  const angle = (hash.readUInt16BE(0) / 65535) * 2 * Math.PI;
  const radiusDeg = 0.002 + (hash.readUInt16BE(2) / 65535) * 0.0012; // ~220-350m
  return {
    latitude: Number((lat + Math.cos(angle) * radiusDeg).toFixed(5)),
    longitude: Number((lng + Math.sin(angle) * radiusDeg).toFixed(5)),
  };
}

export function canSeeExactLocation(post, viewer) {
  if (!post.isSensitive) return true;
  if (!viewer) return false;
  if (viewer.role === 'admin') return true;
  if (viewer.role === 'volunteer' && viewer.isVerified) return true;
  if (viewer.id === post.reporterId) return true;
  return false;
}

export function formatPostForViewer(post, viewer) {
  const exact = canSeeExactLocation(post, viewer);
  if (exact) {
    return { ...post, isBlurredForViewer: false };
  }
  const blurred = blurCoordinates(post.latitude, post.longitude, post.id);
  return {
    ...post,
    latitude: blurred.latitude,
    longitude: blurred.longitude,
    address: `Khu vực ${post.district}, Đà Nẵng (đã làm mờ tọa độ bảo vệ)`,
    contactPhone: null,
    isBlurredForViewer: true,
  };
}
