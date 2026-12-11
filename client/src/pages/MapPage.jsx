import { useCallback, useEffect, useState } from 'react';
import {
  Crosshair,
  List,
  Map as MapIcon,
  MapPin,
  MessageSquare,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { RescueMap } from '../components/map/RescueMap.jsx';
import { PinDetailDrawer } from '../components/rescue/PinDetailDrawer.jsx';
import { CreatePinModal } from '../components/rescue/CreatePinModal.jsx';
import {
  STATUS_META,
  URGENCY_META,
  formatRelativeTime,
} from '../utils/constants.js';

export function MapPage({
  createOpen,
  onCloseCreate,
  onOpenCreate,
  onRequireAuth,
}) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [categories, setCategories] = useState([]);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    status: 'all',
    urgency: 'all',
    categoryId: 'all',
    radiusKm: '',
    search: '',
  });
  const [userLocation, setUserLocation] = useState(null);
  const [selectedPostId, setSelectedPostId] = useState(null);
  const [mobileView, setMobileView] = useState('map'); // map | list

  // Pick location on map for CreatePinModal
  const [pickMode, setPickMode] = useState(false);
  const [pickedCoords, setPickedCoords] = useState(null);

  useEffect(() => {
    apiRequest('/categories').then(setCategories).catch(console.error);
  }, []);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.status !== 'all') params.set('status', filters.status);
      if (filters.urgency !== 'all') params.set('urgency', filters.urgency);
      if (filters.categoryId !== 'all') params.set('categoryId', filters.categoryId);
      if (filters.search.trim()) params.set('search', filters.search.trim());
      if (userLocation) {
        params.set('lat', String(userLocation.lat));
        params.set('lng', String(userLocation.lng));
        if (filters.radiusKm) params.set('radiusKm', String(filters.radiusKm));
      }
      const data = await apiRequest(`/posts?${params.toString()}`);
      setPosts(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [filters, userLocation, user?.id]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  function handleLocateMe() {
    if (!navigator.geolocation) {
      showToast('Trình duyệt không hỗ trợ định vị GPS.', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        showToast('Đã xác định vị trí hiện tại của bạn');
      },
      () => {
        setUserLocation({ lat: 16.0544, lng: 108.2022 });
        showToast('Không lấy được GPS — tạm định vị tại trung tâm Đà Nẵng');
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  }

  const hasActiveFilter =
    filters.status !== 'all' ||
    filters.urgency !== 'all' ||
    filters.categoryId !== 'all' ||
    filters.radiusKm !== '' ||
    filters.search.trim() !== '';

  function resetFilters() {
    setFilters({ status: 'all', urgency: 'all', categoryId: 'all', radiusKm: '', search: '' });
  }

  function handleStartPickOnMap() {
    setMobileView('map');
    setPickMode(true);
  }

  function handlePickLocation(coords) {
    setPickedCoords(coords);
    setPickMode(false);
  }

  const urgentCount = posts.filter((p) => p.urgency === 'urgent' && p.status === 'pending').length;

  return (
    <div className="relative flex-1 flex flex-col md:flex-row overflow-hidden">
      {/* Left Sidebar (List & Filters) */}
      <aside
        className={`${
          mobileView === 'list' ? 'flex' : 'hidden'
        } md:flex flex-col w-full md:w-[370px] lg:w-[400px] bg-white border-r border-slate-200 z-20 shrink-0 h-full overflow-hidden`}
      >
        {/* Filter controls */}
        <div className="p-3.5 border-b border-slate-200 space-y-2.5 bg-slate-50/70">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              placeholder="Tìm theo đường, quận, mô tả..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              className="px-2.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="pending">Đang chờ cứu trợ</option>
              <option value="accepted">Đã tiếp nhận</option>
              <option value="treating">Đang điều trị</option>
              <option value="rescued">Đã hoàn thành</option>
            </select>

            <select
              value={filters.urgency}
              onChange={(e) => setFilters({ ...filters, urgency: e.target.value })}
              className="px-2.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="all">Mọi mức khẩn cấp</option>
              <option value="urgent">Chỉ ca Khẩn cấp</option>
              <option value="normal">Ca Thông thường</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={filters.categoryId}
              onChange={(e) => setFilters({ ...filters, categoryId: e.target.value })}
              className="flex-1 px-2.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="all">Tất cả loài vật</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={filters.radiusKm}
              onChange={(e) => {
                const val = e.target.value;
                setFilters({ ...filters, radiusKm: val });
                if (val && !userLocation) handleLocateMe();
              }}
              className="w-32 px-2.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="">Mọi bán kính</option>
              <option value="2">Trong 2 km</option>
              <option value="5">Trong 5 km</option>
              <option value="10">Trong 10 km</option>
            </select>

            <button
              type="button"
              onClick={handleLocateMe}
              title="Định vị vị trí hiện tại"
              className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                userLocation
                  ? 'bg-teal-700 text-white border-teal-700'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Crosshair className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 pt-0.5">
            <span>Hiển thị {posts.length} điểm cứu trợ</span>
            <div className="flex items-center gap-2">
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-teal-700 font-semibold hover:underline cursor-pointer"
                >
                  Đặt lại lọc
                </button>
              )}
              {urgentCount > 0 && (
                <span className="text-red-600 font-bold">{urgentCount} ca khẩn cấp</span>
              )}
            </div>
          </div>
        </div>

        {/* Rescue Posts List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 pb-20 md:pb-0">
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-400">Đang tải danh sách ca cứu trợ...</div>
          ) : posts.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Không tìm thấy ca cứu trợ nào khớp bộ lọc hiện tại.
            </div>
          ) : (
            posts.map((post) => {
              const st = STATUS_META[post.status] || STATUS_META.pending;
              const urg = URGENCY_META[post.urgency] || URGENCY_META.normal;
              const selected = post.id === selectedPostId;
              return (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => {
                    setSelectedPostId(post.id);
                    setMobileView('map');
                  }}
                  className={`w-full text-left p-3.5 hover:bg-slate-50 transition-colors cursor-pointer ${
                    selected ? 'bg-teal-50/60 border-l-4 border-l-teal-700' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${urg.badgeClass}`}>
                        {urg.label}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${st.badgeClass}`}
                      >
                        {st.shortLabel}
                      </span>
                      {post.isBlurredForViewer && (
                        <ShieldAlert
                          className="w-3.5 h-3.5 text-amber-600"
                          title="Tọa độ đã làm mờ"
                        />
                      )}
                    </div>
                    <span className="text-[11px] text-slate-400 shrink-0">
                      {formatRelativeTime(post.createdAt)}
                    </span>
                  </div>

                  <h3 className="text-sm font-bold text-slate-900 line-clamp-1">{post.title}</h3>

                  <div className="mt-1 flex items-center gap-1 text-xs text-slate-500 line-clamp-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{post.address}</span>
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      {post.category?.name} · Q.{post.district}
                      {post.distanceKm !== undefined ? ` · ${post.distanceKm} km` : ''}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MessageSquare className="w-3 h-3" />
                      {post._count?.comments || 0}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Main Interactive Map */}
      <main
        className={`${
          mobileView === 'map' ? 'block' : 'hidden'
        } md:block flex-1 relative h-full`}
      >
        <RescueMap
          posts={posts}
          selectedPostId={selectedPostId}
          onSelectPost={setSelectedPostId}
          userLocation={userLocation}
          radiusKm={filters.radiusKm}
          pickMode={pickMode}
          onPickLocation={handlePickLocation}
        />

        {/* Map Legend */}
        <div className="hidden sm:flex items-center gap-3 absolute bottom-5 left-5 z-[400] bg-white/95 backdrop-blur-xs px-3.5 py-2 rounded-xl shadow-md border border-slate-200 text-[11px] font-semibold text-slate-700">
          {Object.entries(STATUS_META).map(([key, meta]) => (
            <span key={key} className="inline-flex items-center gap-1.5">
              <span className={`w-2.5 h-2.5 rounded-full ${meta.dotClass}`} />
              {meta.shortLabel}
            </span>
          ))}
        </div>
      </main>

      {/* Mobile bottom switcher */}
      <div className="md:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-[1050] bg-slate-900 text-white rounded-full shadow-xl p-1 flex items-center gap-1 whitespace-nowrap">
        <button
          type="button"
          onClick={() => setMobileView('map')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap ${
            mobileView === 'map' ? 'bg-teal-600 text-white' : 'text-slate-300'
          }`}
        >
          <MapIcon className="w-3.5 h-3.5 shrink-0" />
          Bản đồ
        </button>
        <button
          type="button"
          onClick={() => setMobileView('list')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap ${
            mobileView === 'list' ? 'bg-teal-600 text-white' : 'text-slate-300'
          }`}
        >
          <List className="w-3.5 h-3.5 shrink-0" />
          Danh sách ({posts.length})
        </button>
      </div>

      {/* Detail Drawer */}
      {selectedPostId && (
        <PinDetailDrawer
          postId={selectedPostId}
          onClose={() => setSelectedPostId(null)}
          onUpdated={loadPosts}
          onDeleted={() => {
            setSelectedPostId(null);
            loadPosts();
          }}
          onRequireAuth={onRequireAuth}
        />
      )}

      {/* Quick Create Pin Modal */}
      {createOpen && (
        <CreatePinModal
          categories={categories}
          initialCoords={pickedCoords || userLocation}
          hidden={pickMode}
          onClose={() => {
            setPickMode(false);
            setPickedCoords(null);
            onCloseCreate();
          }}
          onStartPickOnMap={handleStartPickOnMap}
          onCreated={(created) => {
            setPickMode(false);
            setPickedCoords(null);
            onCloseCreate();
            showToast('Đã tạo điểm báo cáo cứu trợ thành công!');
            loadPosts();
            setSelectedPostId(created.id);
          }}
        />
      )}
    </div>
  );
}
