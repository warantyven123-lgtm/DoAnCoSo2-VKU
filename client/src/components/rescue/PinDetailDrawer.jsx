import { useEffect, useState } from 'react';
import {
  BadgeCheck,
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  MessageSquare,
  Phone,
  Send,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import {
  STATUS_META,
  STATUS_ORDER,
  URGENCY_META,
  formatRelativeTime,
  getGoogleMapsUrl,
} from '../../utils/constants.js';

export function PinDetailDrawer({ postId, onClose, onUpdated, onDeleted, onRequireAuth }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [commentText, setCommentText] = useState('');
  const [commentFiles, setCommentFiles] = useState([]);
  const [sendingComment, setSendingComment] = useState(false);

  const [statusNote, setStatusNote] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  async function fetchDetail() {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest(`/posts/${postId}`);
      setPost(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (postId) fetchDetail();
  }, [postId, user?.id]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const canUpdateStatus =
    user &&
    post &&
    (user.role === 'admin' ||
      (user.role === 'volunteer' && user.isVerified) ||
      user.id === post.reporterId);

  const canDelete = user && post && (user.role === 'admin' || user.id === post.reporterId);

  async function handleStatusChange(newStatus) {
    if (!user) return onRequireAuth('Đăng nhập để cập nhật trạng thái cứu trợ');
    setUpdatingStatus(true);
    try {
      const updated = await apiRequest(`/posts/${post.id}/status`, {
        method: 'PATCH',
        body: { status: newStatus, note: statusNote.trim() || undefined },
      });
      setPost((prev) => ({ ...prev, ...updated }));
      setStatusNote('');
      showToast(`Đã cập nhật trạng thái: ${STATUS_META[newStatus]?.shortLabel}`);
      onUpdated();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleCommentSubmit(e) {
    e.preventDefault();
    if (!user) return onRequireAuth('Đăng nhập để bình luận phối hợp cứu trợ');
    if (!commentText.trim()) return;

    setSendingComment(true);
    try {
      const fd = new FormData();
      fd.append('content', commentText.trim());
      commentFiles.forEach((f) => fd.append('images', f));

      const created = await apiRequest(`/posts/${post.id}/comments`, {
        method: 'POST',
        body: fd,
      });
      setPost((prev) => ({
        ...prev,
        comments: [...(prev.comments || []), created],
      }));
      setCommentText('');
      setCommentFiles([]);
      showToast('Đã gửi bình luận phối hợp cứu trợ');
      onUpdated();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSendingComment(false);
    }
  }

  async function handleDelete() {
    if (!confirm('Bạn chắc chắn muốn xóa điểm cứu trợ này?')) return;
    try {
      await apiRequest(`/posts/${post.id}`, { method: 'DELETE' });
      showToast('Đã xóa điểm cứu trợ');
      onDeleted(post.id);
      onClose();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  const statusMeta = post ? STATUS_META[post.status] || STATUS_META.pending : null;
  const urgencyMeta = post ? URGENCY_META[post.urgency] || URGENCY_META.normal : null;
  const currentStepIdx = post ? STATUS_ORDER.indexOf(post.status) : 0;

  return (
    <div className="fixed inset-y-0 right-0 z-[1100] w-full sm:w-[440px] bg-white shadow-2xl border-l border-slate-200 flex flex-col">
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between shrink-0 bg-white">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Chi tiết ca cứu trợ #{postId}
        </span>
        <div className="flex items-center gap-1">
          {canDelete && (
            <button
              type="button"
              onClick={handleDelete}
              title="Xóa ca cứu trợ"
              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chi tiết"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {loading && <div className="text-center py-12 text-sm text-slate-500">Đang tải thông tin...</div>}
        {error && <div className="p-3 rounded-xl bg-red-50 text-red-700 text-xs">{error}</div>}

        {post && !loading && (
          <>
            {/* Badges */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${urgencyMeta.badgeClass}`}>
                {urgencyMeta.label}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${statusMeta.badgeClass}`}
              >
                {statusMeta.label}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700">
                {post.category?.name}
              </span>
            </div>

            {/* Title & meta */}
            <div>
              <h2 className="text-lg font-bold text-slate-900 leading-snug">{post.title}</h2>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {formatRelativeTime(post.createdAt)}
                </span>
                <span className="inline-flex items-center gap-1">
                  Đăng bởi <strong className="text-slate-700">{post.reporter?.name}</strong>
                  {post.reporter?.isVerified && <BadgeCheck className="w-3.5 h-3.5 text-teal-600" />}
                </span>
              </div>
            </div>

            {/* Geo-blurring notice */}
            {post.isBlurredForViewer && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <div>
                  <strong>Vị trí đã được làm mờ (Geo-Blurring).</strong> Chỉ Tình nguyện viên đã xác minh hoặc Quản trị viên mới xem được tọa độ và số điện thoại chính xác.
                </div>
              </div>
            )}

            {/* Photos */}
            {post.images?.length > 0 && (
              <div className="grid grid-cols-2 gap-2">
                {post.images.map((img) => (
                  <a
                    key={img.id}
                    href={img.url}
                    target="_blank"
                    rel="noreferrer"
                    className="block rounded-xl overflow-hidden border border-slate-200 aspect-4/3 bg-slate-100"
                  >
                    <img src={img.url} alt={post.title} className="w-full h-full object-cover" />
                  </a>
                ))}
              </div>
            )}

            {/* Description */}
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
              {post.description}
            </p>

            {/* Location & Google Maps */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex items-start gap-2 text-xs text-slate-700">
                <MapPin className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-slate-900">{post.address}</div>
                  <div className="text-slate-500">Quận {post.district}, Đà Nẵng</div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <a
                  href={getGoogleMapsUrl(post.latitude, post.longitude)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Chỉ đường Google Maps
                </a>
                {post.contactPhone && (
                  <a
                    href={`tel:${post.contactPhone}`}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-semibold transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5 text-teal-700" />
                    {post.contactPhone}
                  </a>
                )}
              </div>
            </div>

            {/* Lifecycle Progress & Controls */}
            <div className="p-4 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Vòng đời cứu trợ
                </h3>
                {post.assignedVolunteer && (
                  <span className="text-[11px] font-medium text-teal-700 inline-flex items-center gap-1">
                    <BadgeCheck className="w-3.5 h-3.5" />
                    {post.assignedVolunteer.name}
                  </span>
                )}
              </div>

              {/* 4-step bar */}
              <div className="grid grid-cols-4 gap-1.5">
                {STATUS_ORDER.map((st, idx) => {
                  const active = idx <= currentStepIdx;
                  return (
                    <div key={st} className="space-y-1">
                      <div
                        className={`h-1.5 rounded-full ${
                          active ? 'bg-teal-600' : 'bg-slate-200'
                        }`}
                      />
                      <div
                        className={`text-[10px] font-semibold leading-tight ${
                          active ? 'text-slate-800' : 'text-slate-400'
                        }`}
                      >
                        {STATUS_META[st].shortLabel}
                      </div>
                    </div>
                  );
                })}
              </div>

              {canUpdateStatus && (
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <input
                    type="text"
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                    placeholder="Ghi chú tiến độ (VD: Đã đưa tới thú y...)"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    {STATUS_ORDER.map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={updatingStatus || post.status === st}
                        onClick={() => handleStatusChange(st)}
                        className={`py-1.5 px-2.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer disabled:opacity-45 ${
                          post.status === st
                            ? 'bg-teal-700 text-white border-teal-700'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {STATUS_META[st].shortLabel}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Status logs */}
              {post.statusLogs?.length > 0 && (
                <div className="pt-2 border-t border-slate-100 space-y-1.5">
                  {post.statusLogs.map((log) => (
                    <div key={log.id} className="flex items-start gap-2 text-[11px] text-slate-600">
                      <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-slate-800">
                          {STATUS_META[log.newStatus]?.shortLabel}
                        </span>
                        {' · '}
                        <span>{log.changedBy?.name}</span>
                        {log.note && <span className="text-slate-500"> — {log.note}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Comments */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5" />
                Phối hợp hiện trường ({post.comments?.length || 0})
              </h3>

              {post.comments?.length === 0 ? (
                <p className="text-xs text-slate-400 italic">
                  Chưa có bình luận nào. Hãy cập nhật thông tin nếu bạn ở gần khu vực này.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {post.comments.map((c) => (
                    <div key={c.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-bold text-slate-800 inline-flex items-center gap-1">
                          {c.user?.name}
                          {c.user?.isVerified && (
                            <BadgeCheck className="w-3.5 h-3.5 text-teal-600" />
                          )}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {formatRelativeTime(c.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                        {c.content}
                      </p>
                      {c.images?.length > 0 && (
                        <div className="mt-2 flex gap-2">
                          {c.images.map((img) => (
                            <a key={img.id} href={img.url} target="_blank" rel="noreferrer">
                              <img
                                src={img.url}
                                alt="Ảnh cập nhật"
                                className="w-20 h-16 object-cover rounded-lg border border-slate-200"
                              />
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Comment composer */}
      {post && !loading && (
        <form
          onSubmit={handleCommentSubmit}
          className="p-3.5 border-t border-slate-200 bg-white shrink-0 space-y-2"
        >
          {commentFiles.length > 0 && (
            <div className="text-[11px] text-teal-700 font-medium flex items-center justify-between">
              <span>Đính kèm {commentFiles.length} ảnh hiện trường</span>
              <button
                type="button"
                onClick={() => setCommentFiles([])}
                className="text-slate-400 hover:text-red-600 cursor-pointer"
              >
                Bỏ chọn
              </button>
            </div>
          )}
          <div className="flex items-center gap-2">
            <label
              title="Đính kèm ảnh cập nhật"
              className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-500 cursor-pointer shrink-0"
            >
              <Camera className="w-4 h-4" />
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => setCommentFiles(Array.from(e.target.files || []).slice(0, 2))}
                className="hidden"
              />
            </label>
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder={
                user ? 'Nhập bình luận phối hợp cứu trợ...' : 'Đăng nhập để bình luận...'
              }
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
            <button
              type="submit"
              disabled={sendingComment || !commentText.trim()}
              className="p-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
