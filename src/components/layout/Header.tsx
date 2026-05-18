import { useState, useEffect } from 'react';
import { Bell, Search, Command } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import type { Notification } from '../../lib/database.types';
import { timeAgo } from '../../lib/utils';

interface HeaderProps {
  title: string;
  subtitle?: string;
  onNotificationClick: () => void;
  unreadCount: number;
  onNavigate?: (view: string) => void;
}

export default function Header({ title, subtitle, onNotificationClick, unreadCount }: HeaderProps) {
  const { profile } = useAuth();
  const [showNotifs, setShowNotifs] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);

  useEffect(() => {
    if (!profile) return;
    supabase
      .from('notifications')
      .select('*')
      .eq('user_id', profile.id)
      .order('created_at', { ascending: false })
      .limit(10)
      .then(({ data }) => setNotifications(data ?? []));
  }, [profile, unreadCount]);

  const markAllRead = async () => {
    if (!profile) return;
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', profile.id)
      .eq('is_read', false);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const typeColors: Record<string, string> = {
    info: 'bg-blue-400',
    success: 'bg-emerald-400',
    warning: 'bg-amber-400',
    error: 'bg-red-400',
    approval: 'bg-emerald-400',
    rejection: 'bg-red-400',
  };

  return (
    <header className="h-14 border-b border-white/[0.06] bg-[#0D0D0F]/80 backdrop-blur-sm flex items-center justify-between px-6 flex-shrink-0 relative z-20">
      <div>
        <h1 className="text-white font-semibold text-base leading-tight">{title}</h1>
        {subtitle && <p className="text-[#4B5563] text-xs">{subtitle}</p>}
      </div>

      <div className="flex items-center gap-2">
        {/* Search hint */}
        <button className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.06] text-[#4B5563] hover:text-white hover:border-white/[0.12] transition-all text-xs">
          <Search className="w-3.5 h-3.5" />
          <span>Search</span>
          <span className="flex items-center gap-0.5 bg-white/[0.06] rounded px-1 py-0.5">
            <Command className="w-2.5 h-2.5" />K
          </span>
        </button>

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={onNotificationClick}
            className="relative w-8 h-8 rounded-lg flex items-center justify-center text-[#6B7280] hover:text-white hover:bg-white/[0.06] transition-all"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
            )}
          </button>

          {showNotifs && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setShowNotifs(false)} />
              <div className="absolute right-0 top-10 w-80 bg-[#141417] border border-white/[0.08] rounded-xl shadow-2xl z-20 overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06]">
                  <p className="text-white text-sm font-semibold">Notifications</p>
                  {unreadCount > 0 && (
                    <button onClick={markAllRead} className="text-blue-400 text-xs hover:text-blue-300">
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-72 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="px-4 py-8 text-center">
                      <Bell className="w-8 h-8 text-[#374151] mx-auto mb-2" />
                      <p className="text-[#4B5563] text-sm">No notifications</p>
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <div key={n.id} className={`px-4 py-3 border-b border-white/[0.04] hover:bg-white/[0.02] transition-colors ${!n.is_read ? 'bg-blue-500/5' : ''}`}>
                        <div className="flex items-start gap-3">
                          <div className={`w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0 ${typeColors[n.type] ?? 'bg-gray-400'}`} />
                          <div className="min-w-0">
                            <p className="text-white text-xs font-medium">{n.title}</p>
                            <p className="text-[#6B7280] text-xs mt-0.5 leading-relaxed">{n.message}</p>
                            <p className="text-[#4B5563] text-[10px] mt-1">{timeAgo(n.created_at)}</p>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
