import { useState, useEffect, type ReactNode } from 'react';
import { useAuth } from '../../context/AuthContext';
import Sidebar from './Sidebar';
import Header from './Header';
import { supabase } from '../../lib/supabase';

// Page title map
const PAGE_TITLES: Record<string, { title: string; subtitle?: string }> = {
  dashboard: { title: 'Dashboard', subtitle: 'Overview of your goals and performance' },
  goals: { title: 'My Goals', subtitle: 'Manage and track your individual goals' },
  checkins: { title: 'Quarterly Check-ins', subtitle: 'Log and review your progress updates' },
  progress: { title: 'My Progress', subtitle: 'Visualize your achievement trends' },
  notifications: { title: 'Notifications', subtitle: 'Stay updated on approvals and alerts' },
  'team-goals': { title: 'Team Goals', subtitle: "Monitor your team's goal portfolio" },
  approvals: { title: 'Pending Approvals', subtitle: 'Review and action goal submissions' },
  'team-analytics': { title: 'Team Analytics', subtitle: 'Performance insights for your team' },
  'all-goals': { title: 'All Goals', subtitle: 'Organization-wide goal visibility' },
  organization: { title: 'Organization', subtitle: 'Manage hierarchy and user profiles' },
  'shared-goals': { title: 'Shared Goals', subtitle: 'Push KPI goals to multiple employees' },
  analytics: { title: 'Analytics', subtitle: 'Organization-wide performance intelligence' },
  intelligence: { title: 'AI Intelligence', subtitle: 'AI-powered workforce analytics and predictive insights' },
  'command-center': { title: 'Command Center', subtitle: 'Organization-wide operational intelligence' },
  reports: { title: 'Reports', subtitle: 'Export and download performance reports' },
  escalations: { title: 'Escalations', subtitle: 'Monitor and resolve escalation workflows' },
  audit: { title: 'Audit Trail', subtitle: 'Full history of all changes and actions' },
  settings: { title: 'Settings', subtitle: 'Configure cycles, rules, and system settings' },
};

interface AppShellProps {
  currentView: string;
  onNavigate: (view: string) => void;
  children: ReactNode;
}

export default function AppShell({ currentView, onNavigate, children }: AppShellProps) {
  const { profile } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!profile) return;
    const fetchUnread = () => {
      supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', profile.id)
        .eq('is_read', false)
        .then(({ count }) => setUnreadCount(count ?? 0));
    };
    fetchUnread();

    const channel = supabase
      .channel('notifications_count')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${profile.id}` }, () => {
        fetchUnread();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [profile]);

  const pageInfo = PAGE_TITLES[currentView] ?? { title: currentView };

  return (
    <div className="flex h-screen bg-[#0A0A0B] overflow-hidden">
      <Sidebar
        currentView={currentView}
        onNavigate={onNavigate}
        notificationCount={unreadCount}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header
          title={pageInfo.title}
          subtitle={pageInfo.subtitle}
          onNotificationClick={() => onNavigate('notifications')}
          unreadCount={unreadCount}
        />

        <main className="flex-1 overflow-y-auto">
          <div className="animate-fadeIn">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
