import { useEffect, useState } from 'react';
import {
  Chart as ChartJS,
  ArcElement,
  BarElement,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import {
  BadgeCheck,
  BarChart3,
  Eye,
  EyeOff,
  Lock,
  MessageSquare,
  ShieldAlert,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { ROLE_LABELS, STATUS_META, formatRelativeTime } from '../utils/constants.js';

ChartJS.register(
  ArcElement,
  BarElement,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler
);

export function AdminDashboard() {
  const { showToast } = useToast();
  const [tab, setTab] = useState('stats'); // stats | posts | users
  const [stats, setStats] = useState(null);
  const [posts, setPosts] = useState([]);
  const [comments, setComments] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  async function loadAll() {
    setLoading(true);
    try {
      const [s, p, c, u] = await Promise.all([
        apiRequest('/admin/stats'),
        apiRequest('/admin/posts'),
        apiRequest('/admin/comments'),
        apiRequest('/admin/users'),
      ]);
      setStats(s);
      setPosts(p);
      setComments(c);
      setUsers(u);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function moderatePost(id, payload) {
    try {
      await apiRequest(`/admin/posts/${id}/moderate`, { method: 'PATCH', body: payload });
      showToast('Đã cập nhật trạng thái kiểm duyệt');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function deletePost(id) {
    if (!confirm('Xóa vĩnh viễn ca cứu trợ này?')) return;
    try {
      await apiRequest(`/posts/${id}`, { method: 'DELETE' });
      showToast('Đã xóa ca cứu trợ');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function toggleComment(id) {
    try {
      await apiRequest(`/admin/comments/${id}/toggle`, { method: 'PATCH' });
      showToast('Đã cập nhật trạng thái bình luận');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function updateUser(id, payload) {
    try {
      await apiRequest(`/admin/users/${id}`, { method: 'PATCH', body: payload });
      showToast('Đã cập nhật thông tin tài khoản');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  if (loading && !stats) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-slate-500">
        Đang tải dữ liệu quản trị...
      </div>
    );
  }

  const districtLabels = stats ? Object.keys(stats.byDistrict) : [];
  const districtCounts = stats ? Object.values(stats.byDistrict) : [];

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header & Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Cổng Quản trị & Kiểm duyệt
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              Thống kê hoạt động cứu trợ, kiểm duyệt nội dung và xác minh tình nguyện viên
            </p>
          </div>

          <div className="inline-flex bg-white p-1 rounded-xl border border-slate-200 shadow-2xs self-start">
            {[
              { id: 'stats', label: 'Thống kê', icon: BarChart3 },
              { id: 'posts', label: 'Kiểm duyệt', icon: ShieldAlert },
              { id: 'users', label: 'Người dùng', icon: Users },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    tab === t.id
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* TAB 1: STATS */}
        {tab === 'stats' && stats && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              {[
                { label: 'Tổng ca hiển thị', value: stats.summary.totalPosts, sub: `${stats.summary.hiddenPosts} ca đang ẩn`, tone: 'text-slate-900' },
                { label: 'Ca khẩn cấp', value: stats.summary.urgentCount, sub: 'Ưu tiên giờ vàng', tone: 'text-red-600' },
                { label: 'Cứu hộ thành công', value: stats.summary.rescuedCount, sub: 'Đã về chủ / về trạm', tone: 'text-emerald-600' },
                { label: 'TNV xác minh', value: stats.summary.verifiedVolunteers, sub: `Trên tổng ${stats.summary.totalUsers} tài khoản`, tone: 'text-teal-700' },
              ].map((card) => (
                <div
                  key={card.label}
                  className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-2xs"
                >
                  <div className="text-xs font-semibold text-slate-500">{card.label}</div>
                  <div className={`text-2xl sm:text-3xl font-extrabold mt-1 ${card.tone}`}>
                    {card.value}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">{card.sub}</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Doughnut: Status */}
              <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-2xs">
                <h3 className="text-sm font-bold text-slate-800 mb-4">Phân bổ theo trạng thái</h3>
                <div className="max-w-[240px] mx-auto">
                  <Doughnut
                    data={{
                      labels: ['Chờ cứu trợ', 'Đã tiếp nhận', 'Đang điều trị', 'Hoàn thành'],
                      datasets: [
                        {
                          data: [
                            stats.byStatus.pending,
                            stats.byStatus.accepted,
                            stats.byStatus.treating,
                            stats.byStatus.rescued,
                          ],
                          backgroundColor: ['#DC2626', '#D97706', '#0284C7', '#059669'],
                          borderWidth: 2,
                          borderColor: '#ffffff',
                        },
                      ],
                    }}
                    options={{ plugins: { legend: { position: 'bottom' } } }}
                  />
                </div>
              </div>

              {/* Bar: District */}
              <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-2xs lg:col-span-2">
                <h3 className="text-sm font-bold text-slate-800 mb-4">
                  Số ca cứu trợ theo Quận / Huyện (Đà Nẵng)
                </h3>
                <Bar
                  data={{
                    labels: districtLabels,
                    datasets: [
                      {
                        label: 'Số ca cứu trợ',
                        data: districtCounts,
                        backgroundColor: '#0F766E',
                        borderRadius: 8,
                      },
                    ],
                  }}
                  options={{
                    responsive: true,
                    plugins: { legend: { display: false } },
                    scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } },
                  }}
                />
              </div>
            </div>

            {/* Line: 7 days */}
            <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-2xs">
              <h3 className="text-sm font-bold text-slate-800 mb-4">
                Xu hướng báo cáo 7 ngày gần nhất
              </h3>
              <div className="h-56">
                <Line
                  data={{
                    labels: stats.byDay.map((d) => d.label),
                    datasets: [
                      {
                        label: 'Ca báo cáo mới',
                        data: stats.byDay.map((d) => d.count),
                        borderColor: '#0F766E',
                        backgroundColor: 'rgba(15, 118, 110, 0.12)',
                        fill: true,
                        tension: 0.35,
                      },
                    ],
                  }}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } },
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: MODERATION */}
        {tab === 'posts' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 font-bold text-sm text-slate-800">
                Danh sách ca cứu trợ ({posts.length})
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase text-[11px]">
                    <tr>
                      <th className="px-4 py-3">Ca cứu trợ</th>
                      <th className="px-4 py-3">Khu vực</th>
                      <th className="px-4 py-3">Trạng thái</th>
                      <th className="px-4 py-3">Bảo vệ vị trí</th>
                      <th className="px-4 py-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {posts.map((p) => (
                      <tr key={p.id} className={p.isHidden ? 'bg-red-50/40 opacity-70' : ''}>
                        <td className="px-4 py-3 max-w-xs">
                          <div className="font-bold text-slate-900 line-clamp-1">
                            #{p.id} {p.title}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {p.reporter?.name} · {formatRelativeTime(p.createdAt)}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-600">Q.{p.district}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                              STATUS_META[p.status]?.badgeClass
                            }`}
                          >
                            {STATUS_META[p.status]?.shortLabel}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => moderatePost(p.id, { isSensitive: !p.isSensitive })}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                              p.isSensitive
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            {p.isSensitive ? 'Đang làm mờ' : 'Công khai'}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => moderatePost(p.id, { isHidden: !p.isHidden })}
                              title={p.isHidden ? 'Hiện lại bài' : 'Ẩn tin rác'}
                              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
                            >
                              {p.isHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => deletePost(p.id)}
                              title="Xóa vĩnh viễn"
                              className="p-1.5 rounded-lg border border-red-200 hover:bg-red-50 text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Comments moderation */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 font-bold text-sm text-slate-800 flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-teal-700" />
                Kiểm duyệt bình luận gần đây ({comments.length})
              </div>
              <div className="divide-y divide-slate-100">
                {comments.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">Chưa có bình luận nào.</div>
                ) : (
                  comments.map((c) => (
                    <div
                      key={c.id}
                      className={`px-5 py-3 flex items-center justify-between gap-4 text-xs ${
                        c.isHidden ? 'bg-red-50/40 opacity-65' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-800">
                          {c.user?.name}{' '}
                          <span className="font-normal text-slate-400">
                            trên ca #{c.post?.id} ({c.post?.title})
                          </span>
                        </div>
                        <div className="text-slate-600 mt-0.5 truncate">{c.content}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleComment(c.id)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 shrink-0 cursor-pointer"
                      >
                        {c.isHidden ? 'Hiện lại' : 'Ẩn bình luận'}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: USERS */}
        {tab === 'users' && (
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 font-bold text-sm text-slate-800">
              Quản lý tài khoản & Cấp huy hiệu Tình nguyện viên ({users.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[11px]">
                  <tr>
                    <th className="px-4 py-3">Người dùng</th>
                    <th className="px-4 py-3">Vai trò</th>
                    <th className="px-4 py-3">Huy hiệu uy tín</th>
                    <th className="px-4 py-3">Hoạt động</th>
                    <th className="px-4 py-3 text-right">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id} className={u.isLocked ? 'bg-red-50/40' : ''}>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900 flex items-center gap-1">
                          {u.name}
                          {u.isVerified && <BadgeCheck className="w-3.5 h-3.5 text-teal-600" />}
                        </div>
                        <div className="text-[11px] text-slate-500">{u.email}</div>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={u.role}
                          onChange={(e) => updateUser(u.id, { role: e.target.value })}
                          className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs font-medium"
                        >
                          <option value="user">{ROLE_LABELS.user}</option>
                          <option value="volunteer">{ROLE_LABELS.volunteer}</option>
                          <option value="admin">{ROLE_LABELS.admin}</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => updateUser(u.id, { isVerified: !u.isVerified })}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                            u.isVerified
                              ? 'bg-teal-100 text-teal-800'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          <BadgeCheck className="w-3.5 h-3.5" />
                          {u.isVerified ? 'Đã xác minh' : 'Cấp huy hiệu'}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {u._count?.reportedPosts || 0} ca · {u._count?.comments || 0} bình luận
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => updateUser(u.id, { isLocked: !u.isLocked })}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                            u.isLocked
                              ? 'bg-red-600 text-white hover:bg-red-700'
                              : 'border border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {u.isLocked ? (
                            <>
                              <Unlock className="w-3.5 h-3.5" /> Mở khóa
                            </>
                          ) : (
                            <>
                              <Lock className="w-3.5 h-3.5" /> Khóa
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
