import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Crosshair,
  MapPin,
  ShieldAlert,
  X,
} from 'lucide-react';
import { apiRequest } from '../../api/client.js';
import { DANANG_CENTER, DANANG_DISTRICTS } from '../../utils/constants.js';

export function CreatePinModal({
  categories,
  initialCoords,
  hidden = false,
  onClose,
  onStartPickOnMap,
  onCreated,
}) {
  const [form, setForm] = useState({
    title: '',
    description: '',
    categoryId: categories[0]?.id || 1,
    urgency: 'urgent',
    latitude: initialCoords?.lat ?? DANANG_CENTER[0],
    longitude: initialCoords?.lng ?? DANANG_CENTER[1],
    address: '',
    district: 'Hải Châu',
    contactPhone: '',
    isSensitive: false,
  });

  useEffect(() => {
    if (initialCoords?.lat !== undefined && initialCoords?.lng !== undefined) {
      setForm((prev) => ({
        ...prev,
        latitude: initialCoords.lat,
        longitude: initialCoords.lng,
      }));
    }
  }, [initialCoords?.lat, initialCoords?.lng]);
  const [files, setFiles] = useState([]);
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  function handleGetGPS() {
    if (!navigator.geolocation) {
      setError('Trình duyệt không hỗ trợ định vị GPS. Hãy chọn vị trí trực tiếp trên bản đồ.');
      return;
    }
    setLocating(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
        }));
        setLocating(false);
      },
      () => {
        setError('Không lấy được GPS (chưa cấp quyền hoặc thiếu HTTPS). Bạn hãy dùng nút "Chấm trên bản đồ".');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  function handleFileChange(e) {
    const picked = Array.from(e.target.files || []).slice(0, 4);
    setFiles(picked);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, String(v)));
      files.forEach((file) => fd.append('images', file));

      const created = await apiRequest('/posts', { method: 'POST', body: fd });
      onCreated(created);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className={`fixed inset-0 z-[1200] bg-slate-900/55 backdrop-blur-xs items-end sm:items-center justify-center sm:p-4 ${
        hidden ? 'hidden' : 'flex'
      }`}
    >
      <div className="bg-white w-full sm:max-w-lg sm:rounded-2xl rounded-t-2xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              Báo cáo ca cứu trợ nhanh
            </h2>
            <p className="text-xs text-slate-500">Điền nhanh trong 30 giây để tình nguyện viên tiếp cận</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng form báo cáo"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <form id="create-pin-form" onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
              {error}
            </div>
          )}

          {/* Urgency */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Mức độ khẩn cấp
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setForm({ ...form, urgency: 'urgent' })}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  form.urgency === 'urgent'
                    ? 'bg-red-600 text-white border-red-600 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <AlertTriangle className="w-4 h-4" />
                Khẩn cấp (Tai nạn/Nguy kịch)
              </button>
              <button
                type="button"
                onClick={() => setForm({ ...form, urgency: 'normal' })}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  form.urgency === 'normal'
                    ? 'bg-teal-700 text-white border-teal-700 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                Thông thường (Đi lạc/Bỏ rơi)
              </button>
            </div>
          </div>

          {/* Category */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Loài vật</label>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setForm({ ...form, categoryId: cat.id })}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                    Number(form.categoryId) === cat.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {/* GPS / Location */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">
                Vị trí hiện trường ({form.latitude}, {form.longitude})
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleGetGPS}
                disabled={locating}
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                <Crosshair className="w-3.5 h-3.5" />
                {locating ? 'Đang lấy GPS...' : 'Lấy GPS tự động'}
              </button>
              <button
                type="button"
                onClick={onStartPickOnMap}
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5" />
                Chấm trên bản đồ
              </button>
            </div>
          </div>

          {/* Title */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tiêu đề ngắn gọn *
            </label>
            <input
              type="text"
              required
              minLength={4}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="VD: Chó con bị thương chân sau gần Cầu Rồng"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          {/* Address + District */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Địa chỉ / Mốc dễ nhận biết *
              </label>
              <input
                type="text"
                required
                minLength={3}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Số nhà, tên đường, gần quán..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Quận / Huyện</label>
              <select
                value={form.district}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {DANANG_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Mô tả tình trạng hiện trường *
            </label>
            <textarea
              rows={3}
              required
              minLength={8}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Tình trạng vết thương, có ăn uống được không, có cần lồng/xe hỗ trợ không..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600 resize-none"
            />
          </div>

          {/* Phone + Photos */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                SĐT liên hệ tại hiện trường
              </label>
              <input
                type="tel"
                value={form.contactPhone}
                onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                placeholder="0905..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Ảnh hiện trường (tối đa 4 ảnh)
              </label>
              <label className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-slate-300 hover:border-teal-600 hover:bg-teal-50/40 text-xs font-semibold text-slate-600 cursor-pointer transition-colors">
                <Camera className="w-4 h-4 text-teal-700" />
                <span>{files.length > 0 ? `Đã chọn ${files.length} ảnh` : 'Chọn / Chụp ảnh'}</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Geo-blurring toggle */}
          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50/80 border border-amber-200 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isSensitive}
              onChange={(e) => setForm({ ...form, isSensitive: e.target.checked })}
              className="mt-0.5 accent-teal-700 w-4 h-4"
            />
            <div className="text-xs leading-relaxed">
              <span className="font-semibold text-amber-900 flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5" />
                Ca nhạy cảm — Bật làm mờ tọa độ (Geo-Blurring)
              </span>
              <span className="text-amber-800/90">
                Ẩn địa chỉ chính xác với người lạ để tránh kẻ xấu lợi dụng. Chỉ Tình nguyện viên xác minh & Admin thấy tọa độ thật.
              </span>
            </div>
          </label>
        </form>

        {/* Fixed footer */}
        <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/80 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-200/70 transition-colors cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="submit"
            form="create-pin-form"
            disabled={submitting}
            className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors cursor-pointer"
          >
            {submitting ? 'Đang gửi báo cáo...' : 'Gửi điểm cứu trợ'}
          </button>
        </div>
      </div>
    </div>
  );
}
