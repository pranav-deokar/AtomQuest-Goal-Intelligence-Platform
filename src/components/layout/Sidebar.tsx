import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  Target, LayoutDashboard, CheckSquare, BarChart3, Users,
  Settings, Bell, LogOut, ChevronLeft, ChevronRight,
  ClipboardList, FileText, Shield, TrendingUp, AlertTriangle,
  Building2, Zap, Brain, Radio
} from 'lucide-react';
import { clsx, getInitials } from '../../lib/utils';

interface NavItem {
  icon: React.ElementType;
  label: string;
  view: string;
  badge?: number;
}

interface SidebarProps {
  currentView: string;
  onNavigate: (view: string) => void;
  notificationCount?: number;
}

export default function Sidebar({ currentView, onNavigate, notificationCount = 0 }: SidebarProps) {
  const { profile, signOut } = useAuth();
  const [collapsed, setCollapsed] = useState(false);

  const employeeNav: NavItem[] = [
    { icon: LayoutDashboard, label: 'Dashboard', view: 'dashboard' },
    { icon: Target, label: 'My Goals', view: 'goals' },
    { icon: CheckSquare, label: 'Check-ins', view: 'checkins' },
    { icon: TrendingUp, label: 'My Progress', view: 'progress' },
    { icon: Bell, label: 'Notifications', view: 'notifications', badge: notificationCount },
  ];

  const managerNav: NavItem[] = [
    { icon: LayoutDashboard, label: 'Dashboard', view: 'dashboard' },
    { icon: Target, label: 'My Goals', view: 'goals' },
    { icon: Users, label: 'Team Goals', view: 'team-goals' },
    { icon: ClipboardList, label: 'Approvals', view: 'approvals' },
    { icon: CheckSquare, label: 'Check-ins', view: 'checkins' },
    { icon: BarChart3, label: 'Team Analytics', view: 'team-analytics' },
    { icon: Bell, label: 'Notifications', view: 'notifications', badge: notificationCount },
  ];

  const adminNav: NavItem[] = [
    { icon: LayoutDashboard, label: 'Dashboard', view: 'dashboard' },
    { icon: Radio, label: 'Command Center', view: 'command-center' },
    { icon: Brain, label: 'AI Intelligence', view: 'intelligence' },
    { icon: Target, label: 'All Goals', view: 'all-goals' },
    { icon: Building2, label: 'Organization', view: 'organization' },
    { icon: Zap, label: 'Shared Goals', view: 'shared-goals' },
    { icon: BarChart3, label: 'Analytics', view: 'analytics' },
    { icon: FileText, label: 'Reports', view: 'reports' },
    { icon: AlertTriangle, label: 'Escalations', view: 'escalations' },
    { icon: Shield, label: 'Audit Trail', view: 'audit' },
    { icon: Settings, label: 'Settings', view: 'settings' },
    { icon: Bell, label: 'Notifications', view: 'notifications', badge: notificationCount },
  ];

  const navItems =
    profile?.role === 'admin'
      ? adminNav
      : profile?.role === 'manager'
      ? managerNav
      : employeeNav;

  const roleColors: Record<string, string> = {
    admin: 'from-amber-500/20 to-amber-500/5 text-amber-400 border-amber-500/20',
    manager: 'from-blue-500/20 to-blue-500/5 text-blue-400 border-blue-500/20',
    employee: 'from-emerald-500/20 to-emerald-500/5 text-emerald-400 border-emerald-500/20',
  };
  const roleLabels: Record<string, string> = {
    admin: 'Admin / HR',
    manager: 'Manager L1',
    employee: 'Employee',
  };

  return (
    <aside
      className={clsx(
        'flex flex-col h-full bg-[#0D0D0F] border-r border-white/[0.06] transition-all duration-300 ease-in-out',
        collapsed ? 'w-[68px]' : 'w-[240px]'
      )}
    >
      {/* Logo */}
      <div className={clsx('flex items-center h-14 border-b border-white/[0.06] flex-shrink-0', collapsed ? 'justify-center px-3' : 'px-4 gap-3')}>
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center flex-shrink-0 shadow-lg shadow-blue-500/20">
          <Target className="w-4 h-4 text-white" />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="text-white text-sm font-semibold tracking-tight">AtomQuest</p>
            <p className="text-[#4B5563] text-[10px] tracking-widest uppercase">Goals</p>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 py-4 space-y-0.5 overflow-y-auto px-2 overflow-x-hidden">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = currentView === item.view;
          return (
            <button
              key={item.view}
              onClick={() => onNavigate(item.view)}
              title={collapsed ? item.label : undefined}
              className={clsx(
                'w-full flex items-center rounded-lg transition-all duration-150 group relative',
                collapsed ? 'justify-center px-0 py-2.5' : 'gap-3 px-3 py-2',
                active
                  ? 'bg-blue-500/10 text-blue-400'
                  : 'text-[#6B7280] hover:text-white hover:bg-white/[0.04]'
              )}
            >
              <div className="relative flex-shrink-0">
                <Icon className="w-4 h-4" />
                {item.badge && item.badge > 0 && (
                  <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-red-500 rounded-full text-[9px] text-white flex items-center justify-center font-bold">
                    {item.badge > 9 ? '9+' : item.badge}
                  </span>
                )}
              </div>
              {!collapsed && (
                <span className="text-sm font-medium truncate">{item.label}</span>
              )}
              {active && !collapsed && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 bg-blue-400 rounded-r-full" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Profile */}
      <div className="flex-shrink-0 border-t border-white/[0.06] p-2 space-y-1">
        {!collapsed && profile && (
          <div className={clsx(
            'flex items-center gap-2.5 px-3 py-2 rounded-lg bg-gradient-to-r border',
            roleColors[profile.role] ?? 'from-gray-500/10 to-gray-500/5 text-gray-400 border-gray-500/20'
          )}>
            <div className="w-7 h-7 rounded-full bg-current/10 flex items-center justify-center flex-shrink-0 text-[10px] font-bold">
              {getInitials(profile.full_name)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-white text-xs font-medium truncate">{profile.full_name}</p>
              <p className="text-[10px] opacity-70 capitalize">{roleLabels[profile.role]}</p>
            </div>
          </div>
        )}

        <button
          onClick={signOut}
          title={collapsed ? 'Sign Out' : undefined}
          className={clsx(
            'w-full flex items-center rounded-lg text-[#6B7280] hover:text-red-400 hover:bg-red-400/5 transition-all',
            collapsed ? 'justify-center py-2.5' : 'gap-3 px-3 py-2'
          )}
        >
          <LogOut className="w-4 h-4 flex-shrink-0" />
          {!collapsed && <span className="text-sm">Sign Out</span>}
        </button>

        <button
          onClick={() => setCollapsed(!collapsed)}
          className={clsx(
            'w-full flex items-center rounded-lg text-[#4B5563] hover:text-white hover:bg-white/[0.04] transition-all',
            collapsed ? 'justify-center py-2.5' : 'gap-3 px-3 py-2'
          )}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : (
            <>
              <ChevronLeft className="w-4 h-4 flex-shrink-0" />
              <span className="text-xs">Collapse</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
