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

// Deterministic ~220-300m offset so blurred pins stay stable on map refresh
export function blurCoordinates(lat, lng, seedId = 1) {
  const angle = ((seedId * 137.508) % 360) * (Math.PI / 180);
  const radiusDeg = 0.0024; // ~260m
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
