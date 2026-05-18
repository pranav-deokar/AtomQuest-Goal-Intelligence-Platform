import { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './components/ui/Toast';
import CommandPalette from './components/ui/CommandPalette';
import LoginPage from './pages/LoginPage';
import AppShell from './components/layout/AppShell';

// Employee pages
import EmployeeDashboard from './pages/employee/Dashboard';
import GoalsPage from './pages/employee/GoalsPage';
import CheckinsPage from './pages/employee/CheckinsPage';
import ProgressPage from './pages/employee/ProgressPage';

// Manager pages
import ManagerDashboard from './pages/manager/Dashboard';
import ApprovalsPage from './pages/manager/ApprovalsPage';
import TeamGoalsPage from './pages/manager/TeamGoalsPage';

// Admin pages
import AdminDashboard from './pages/admin/Dashboard';
import AllGoalsPage from './pages/admin/AllGoalsPage';
import AnalyticsPage from './pages/admin/AnalyticsPage';
import AuditTrailPage from './pages/admin/AuditTrailPage';
import ReportsPage from './pages/admin/ReportsPage';
import SharedGoalsPage from './pages/admin/SharedGoalsPage';
import OrganizationPage from './pages/admin/OrganizationPage';
import EscalationsPage from './pages/admin/EscalationsPage';
import SettingsPage from './pages/admin/SettingsPage';
import AIIntelligencePage from './pages/admin/AIIntelligencePage';
import CommandCenter from './pages/admin/CommandCenter';

// Shared pages
import NotificationsPage from './pages/shared/NotificationsPage';

function AppContent() {
  const { user, profile, loading } = useAuth();
  const [currentView, setCurrentView] = useState('dashboard');
  const [cmdPaletteOpen, setCmdPaletteOpen] = useState(false);

  useEffect(() => {
    setCurrentView('dashboard');
  }, [profile?.role]);

  // Command palette keyboard shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setCmdPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#060607] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center depth-glow-blue">
              <div className="w-5 h-5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
            </div>
            <div className="absolute inset-0 rounded-2xl border border-blue-400/20 animate-pulse-ring" />
          </div>
          <p className="text-[#4B5563] text-sm font-medium">Initializing AtomQuest...</p>
        </div>
      </div>
    );
  }

  if (!user || !profile) {
    return <LoginPage />;
  }

  const renderContent = () => {
    if (currentView === 'notifications') return <NotificationsPage />;

    if (profile.role === 'employee') {
      switch (currentView) {
        case 'dashboard': return <EmployeeDashboard onNavigate={setCurrentView} />;
        case 'goals': return <GoalsPage />;
        case 'checkins': return <CheckinsPage />;
        case 'progress': return <ProgressPage />;
        default: return <EmployeeDashboard onNavigate={setCurrentView} />;
      }
    }

    if (profile.role === 'manager') {
      switch (currentView) {
        case 'dashboard': return <ManagerDashboard onNavigate={setCurrentView} />;
        case 'goals': return <GoalsPage />;
        case 'team-goals': return <TeamGoalsPage />;
        case 'approvals': return <ApprovalsPage />;
        case 'checkins': return <CheckinsPage />;
        case 'team-analytics': return <AnalyticsPage />;
        default: return <ManagerDashboard onNavigate={setCurrentView} />;
      }
    }

    if (profile.role === 'admin') {
      switch (currentView) {
        case 'dashboard': return <AdminDashboard onNavigate={setCurrentView} />;
        case 'all-goals': return <AllGoalsPage />;
        case 'organization': return <OrganizationPage />;
        case 'shared-goals': return <SharedGoalsPage />;
        case 'analytics': return <AnalyticsPage />;
        case 'intelligence': return <AIIntelligencePage />;
        case 'command-center': return <CommandCenter />;
        case 'reports': return <ReportsPage />;
        case 'escalations': return <EscalationsPage />;
        case 'audit': return <AuditTrailPage />;
        case 'settings': return <SettingsPage />;
        default: return <AdminDashboard onNavigate={setCurrentView} />;
      }
    }

    return <div className="p-6 text-white">Unknown role</div>;
  };

  return (
    <>
      <AppShell currentView={currentView} onNavigate={setCurrentView}>
        {renderContent()}
      </AppShell>
      <CommandPalette
        open={cmdPaletteOpen}
        onClose={() => setCmdPaletteOpen(false)}
        onNavigate={setCurrentView}
        role={profile?.role ?? 'employee'}
      />
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <AppContent />
      </ToastProvider>
    </AuthProvider>
  );
}
