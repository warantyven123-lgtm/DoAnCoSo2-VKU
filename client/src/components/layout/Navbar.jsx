import { BadgeCheck, LogOut, MapPin, Plus, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { ROLE_LABELS } from '../../utils/constants.js';

export function Navbar({ activePage, onNavigate, onOpenAuth, onOpenCreate }) {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-[1050] h-15 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-3 sm:px-5 flex items-center justify-between gap-2 shrink-0">
      {/* Brand */}
      <button
        type="button"
        onClick={() => onNavigate('map')}
        className="flex items-center gap-2 text-left group cursor-pointer shrink-0"
      >
        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-teal-700 text-white flex items-center justify-center shadow-sm group-hover:bg-teal-800 transition-colors shrink-0">
          <MapPin className="w-4 h-4 sm:w-5 sm:h-5" />
        </div>
        <div className="leading-tight">
          <div className="font-extrabold text-slate-900 text-sm sm:text-base tracking-tight whitespace-nowrap">
            PawMap <span className="text-teal-700">Đà Nẵng</span>
          </div>
          <div className="hidden sm:block text-[11px] text-slate-500 font-medium">
            Bản đồ cứu trợ động vật thời gian thực
          </div>
        </div>
      </button>

      {/* Actions */}
      <div className="flex items-center gap-2">
        {user?.role === 'admin' && (
          <button
            type="button"
            onClick={() => onNavigate(activePage === 'admin' ? 'map' : 'admin')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              activePage === 'admin'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span className="hidden sm:inline">
              {activePage === 'admin' ? 'Về Bản đồ' : 'Quản trị'}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenCreate}
          className="inline-flex items-center gap-1.5 px-2.5 sm:px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[2.5] shrink-0" />
          <span>Báo cáo gấp</span>
        </button>

        {user ? (
          <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
            <div className="hidden md:flex flex-col items-end leading-tight">
              <span className="text-xs font-semibold text-slate-800 flex items-center gap-1">
                {user.name}
                {user.isVerified && (
                  <BadgeCheck
                    className="w-3.5 h-3.5 text-teal-600 shrink-0"
                    title="Tình nguyện viên / Trạm cứu hộ đã xác minh"
                  />
                )}
              </span>
              <span className="text-[11px] text-slate-500">{ROLE_LABELS[user.role]}</span>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Đăng xuất"
              className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenAuth}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
          >
            <User className="w-4 h-4" />
            <span>Đăng nhập</span>
          </button>
        )}
      </div>
    </header>
  );
}
