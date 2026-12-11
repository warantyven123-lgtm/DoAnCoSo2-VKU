export const DANANG_CENTER = [16.0544, 108.2022];

export const DANANG_DISTRICTS = [
  'Hải Châu',
  'Sơn Trà',
  'Ngũ Hành Sơn',
  'Thanh Khê',
  'Liên Chiểu',
  'Cẩm Lệ',
  'Hòa Vang',
];

export const STATUS_META = {
  pending: {
    label: 'Đang chờ cứu trợ',
    shortLabel: 'Chờ cứu trợ',
    color: '#DC2626',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
    dotClass: 'bg-red-600',
  },
  accepted: {
    label: 'Đã có người tiếp nhận',
    shortLabel: 'Đã tiếp nhận',
    color: '#D97706',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    dotClass: 'bg-amber-500',
  },
  treating: {
    label: 'Đang điều trị',
    shortLabel: 'Đang điều trị',
    color: '#0284C7',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    dotClass: 'bg-sky-600',
  },
  rescued: {
    label: 'Đã tìm được chủ / về trạm',
    shortLabel: 'Hoàn thành',
    color: '#059669',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-600',
  },
};

export const STATUS_ORDER = ['pending', 'accepted', 'treating', 'rescued'];

export const URGENCY_META = {
  urgent: {
    label: 'Khẩn cấp',
    badgeClass: 'bg-red-600 text-white',
  },
  normal: {
    label: 'Thông thường',
    badgeClass: 'bg-slate-100 text-slate-700 border border-slate-200',
  },
};

export const ROLE_LABELS = {
  admin: 'Quản trị viên',
  volunteer: 'Tình nguyện viên',
  user: 'Thành viên',
};

export function formatRelativeTime(dateStr) {
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Vừa xong';
  if (mins < 60) return `${mins} phút trước`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} giờ trước`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days} ngày trước`;
  return new Date(dateStr).toLocaleDateString('vi-VN');
}

export function getGoogleMapsUrl(lat, lng) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}
