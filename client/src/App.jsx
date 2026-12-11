import { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { Navbar } from './components/layout/Navbar.jsx';
import { AuthModal } from './components/auth/AuthModal.jsx';
import { MapPage } from './pages/MapPage.jsx';
import { AdminDashboard } from './pages/AdminDashboard.jsx';

function AppShell() {
  const { user } = useAuth();
  const [activePage, setActivePage] = useState('map');
  const [authModalNotice, setAuthModalNotice] = useState(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  function openAuth(notice = '') {
    setAuthModalNotice(notice);
    setAuthOpen(true);
  }

  function handleOpenCreate() {
    if (!user) {
      openAuth('Đăng nhập để tạo điểm báo cáo cứu trợ');
      return;
    }
    setActivePage('map');
    setCreateOpen(true);
  }

  const showingAdmin = activePage === 'admin' && user?.role === 'admin';

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-slate-50">
      <Navbar
        activePage={showingAdmin ? 'admin' : 'map'}
        onNavigate={setActivePage}
        onOpenAuth={() => openAuth('')}
        onOpenCreate={handleOpenCreate}
      />

      {showingAdmin ? (
        <AdminDashboard />
      ) : (
        <MapPage
          createOpen={createOpen}
          onCloseCreate={() => setCreateOpen(false)}
          onOpenCreate={handleOpenCreate}
          onRequireAuth={openAuth}
        />
      )}

      {authOpen && (
        <AuthModal
          initialNotice={authModalNotice}
          onClose={() => setAuthOpen(false)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ToastProvider>
  );
}
