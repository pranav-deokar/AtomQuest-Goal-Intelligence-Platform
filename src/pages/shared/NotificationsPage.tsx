import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import type { Notification } from '../../lib/database.types';
import { timeAgo } from '../../lib/utils';
import { Bell, CheckCircle, Info, AlertTriangle, XCircle, CheckCheck } from 'lucide-react';

export default function NotificationsPage() {
  const { profile } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchNotifications = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', profile.id)
      .order('created_at', { ascending: false });
    setNotifications(data ?? []);
    setLoading(false);
  }, [profile]);

  useEffect(() => { fetchNotifications(); }, [fetchNotifications]);

  const markAllRead = async () => {
    if (!profile) return;
    await supabase.from('notifications').update({ is_read: true }).eq('user_id', profile.id).eq('is_read', false);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const markRead = async (id: string) => {
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
    setNotifications((prev) => prev.map((n) => n.id === id ? { ...n, is_read: true } : n));
  };

  const icons: Record<string, React.ElementType> = {
    success: CheckCircle,
    error: XCircle,
    warning: AlertTriangle,
    info: Info,
    approval: CheckCircle,
    rejection: XCircle,
  };

  const colors: Record<string, string> = {
    success: 'text-emerald-400',
    error: 'text-red-400',
    warning: 'text-amber-400',
    info: 'text-blue-400',
    approval: 'text-emerald-400',
    rejection: 'text-red-400',
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="p-6 max-w-[800px] space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <p className="text-white text-sm">{notifications.length} notifications</p>
          {unreadCount > 0 && (
            <span className="text-xs px-2 py-0.5 bg-blue-400/10 text-blue-400 border border-blue-400/20 rounded-full">
              {unreadCount} unread
            </span>
          )}
        </div>
        {unreadCount > 0 && (
          <button
            onClick={markAllRead}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-[#9CA3AF] hover:text-white bg-[#141417] border border-white/[0.06] rounded-lg transition-all"
          >
            <CheckCheck className="w-4 h-4" />
            Mark all read
          </button>
        )}
      </div>

      {loading ? (
        <div className="text-[#4B5563] text-sm">Loading...</div>
      ) : notifications.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 bg-[#141417] border border-white/[0.06] rounded-xl text-center">
          <Bell className="w-12 h-12 text-[#374151] mb-3" />
          <p className="text-white font-medium mb-1">No notifications</p>
          <p className="text-[#4B5563] text-sm">You're all caught up!</p>
        </div>
      ) : (
        <div className="bg-[#141417] border border-white/[0.06] rounded-xl overflow-hidden">
          <div className="divide-y divide-white/[0.04]">
            {notifications.map((n) => {
              const Icon = icons[n.type] ?? Info;
              const color = colors[n.type] ?? 'text-blue-400';
              return (
                <div
                  key={n.id}
                  className={`flex items-start gap-4 px-5 py-4 hover:bg-white/[0.02] transition-colors cursor-pointer ${!n.is_read ? 'bg-blue-500/[0.03]' : ''}`}
                  onClick={() => !n.is_read && markRead(n.id)}
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${!n.is_read ? 'bg-current/10' : 'bg-white/[0.03]'} ${color}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3">
                      <p className={`text-sm font-medium ${!n.is_read ? 'text-white' : 'text-[#9CA3AF]'}`}>{n.title}</p>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="text-[#4B5563] text-xs">{timeAgo(n.created_at)}</span>
                        {!n.is_read && <span className="w-2 h-2 rounded-full bg-blue-400 flex-shrink-0" />}
                      </div>
                    </div>
                    <p className={`text-xs mt-0.5 leading-relaxed ${!n.is_read ? 'text-[#9CA3AF]' : 'text-[#6B7280]'}`}>{n.message}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
