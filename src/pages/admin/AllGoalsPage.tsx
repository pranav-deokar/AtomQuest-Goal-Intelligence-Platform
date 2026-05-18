import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import type { Goal, Profile } from '../../lib/database.types';
import { getStatusLabel, getStatusColor, formatDate, createAuditLog, createNotification } from '../../lib/utils';
import { useToast } from '../../components/ui/Toast';
import { Badge } from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import { Lock, Unlock, Search, Filter, Target } from 'lucide-react';

export default function AllGoalsPage() {
  const { profile } = useAuth();
  const toast = useToast();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [unlockModal, setUnlockModal] = useState<Goal | null>(null);
  const [unlockReason, setUnlockReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchGoals = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('goals')
      .select('*, employee:profiles!goals_employee_id_fkey(full_name, email, designation, department:departments(name)), manager:profiles!goals_manager_id_fkey(full_name), thrust_area:thrust_areas(*)')
      .order('updated_at', { ascending: false });
    setGoals(data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchGoals(); }, [fetchGoals]);

  const handleUnlock = async () => {
    if (!profile || !unlockModal) return;
    setSubmitting(true);
    const { error } = await supabase
      .from('goals')
      .update({ is_locked: false, status: 'rework', manager_notes: `Admin unlocked: ${unlockReason}` })
      .eq('id', unlockModal.id);
    if (error) { toast('error', 'Failed to unlock goal'); setSubmitting(false); return; }
    await createAuditLog('goals', unlockModal.id, 'unlocked', profile.id, `Goal unlocked by admin. Reason: ${unlockReason}`, { is_locked: true }, { is_locked: false, reason: unlockReason });
    await createNotification(unlockModal.employee_id, 'Goal Unlocked', `Your goal "${unlockModal.title}" has been unlocked by Admin for revision.`, 'warning');
    toast('success', 'Goal unlocked and returned for rework');
    setSubmitting(false);
    setUnlockModal(null);
    setUnlockReason('');
    fetchGoals();
  };

  const filtered = goals.filter((g) => {
    const matchSearch = !search || g.title.toLowerCase().includes(search.toLowerCase()) ||
      (g.employee as Profile | undefined)?.full_name.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === 'all' || g.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const statusCounts: Record<string, number> = goals.reduce((acc, g) => {
    acc[g.status] = (acc[g.status] ?? 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="p-6 max-w-[1400px] space-y-5">
      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4B5563]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search goals or employees..."
            className="w-full bg-[#141417] border border-white/[0.08] rounded-lg pl-9 pr-4 py-2 text-white placeholder-[#4B5563] text-sm focus:outline-none focus:border-blue-500/50"
          />
        </div>
        <div className="flex items-center gap-1 flex-wrap">
          <button
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${statusFilter === 'all' ? 'bg-blue-500/10 border-blue-500/30 text-blue-300' : 'bg-[#141417] border-white/[0.06] text-[#6B7280] hover:text-white'}`}
          >
            All ({goals.length})
          </button>
          {Object.entries(statusCounts).map(([status, count]) => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${statusFilter === status ? 'bg-blue-500/10 border-blue-500/30 text-blue-300' : 'bg-[#141417] border-white/[0.06] text-[#6B7280] hover:text-white'}`}
            >
              {status} ({count})
            </button>
          ))}
        </div>
      </div>

      {/* Summary */}
      <div className="flex items-center gap-3 text-sm text-[#6B7280]">
        <Filter className="w-4 h-4" />
        Showing {filtered.length} of {goals.length} goals
      </div>

      {/* Goals table */}
      <div className="bg-[#141417] border border-white/[0.06] rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-[#4B5563] text-sm">Loading all goals...</div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Target className="w-10 h-10 text-[#374151] mb-3" />
            <p className="text-white font-medium mb-1">No goals found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-white/[0.02] text-[#4B5563] text-xs">
                  <th className="text-left px-5 py-3 font-medium">Goal</th>
                  <th className="text-left px-3 py-3 font-medium">Employee</th>
                  <th className="text-left px-3 py-3 font-medium">Manager</th>
                  <th className="text-left px-3 py-3 font-medium">Thrust Area</th>
                  <th className="text-center px-3 py-3 font-medium">Weight</th>
                  <th className="text-left px-3 py-3 font-medium">Status</th>
                  <th className="text-left px-3 py-3 font-medium">Updated</th>
                  <th className="text-right px-5 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {filtered.map((goal) => {
                  const emp = goal.employee as Profile | undefined;
                  const mgr = goal.manager as Profile | undefined;
                  return (
                    <tr key={goal.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          {goal.is_locked && <Lock className="w-3 h-3 text-amber-400 flex-shrink-0" />}
                          <div>
                            <p className="text-white text-sm font-medium">{goal.title}</p>
                            <p className="text-[#4B5563] text-xs">{goal.uom.replace('_', ' ')}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <p className="text-white text-xs">{emp?.full_name ?? '—'}</p>
                        <p className="text-[#4B5563] text-[10px]">{(emp?.department as { name?: string } | undefined)?.name ?? ''}</p>
                      </td>
                      <td className="px-3 py-3 text-[#9CA3AF] text-xs">{mgr?.full_name ?? '—'}</td>
                      <td className="px-3 py-3 text-[#9CA3AF] text-xs">{goal.thrust_area?.name ?? '—'}</td>
                      <td className="px-3 py-3 text-center text-white text-sm font-mono">{goal.weightage}%</td>
                      <td className="px-3 py-3">
                        <Badge className={getStatusColor(goal.status)}>{getStatusLabel(goal.status)}</Badge>
                      </td>
                      <td className="px-3 py-3 text-[#6B7280] text-xs">{formatDate(goal.updated_at)}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-2">
                          {goal.is_locked ? (
                            <button
                              onClick={() => setUnlockModal(goal)}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 text-xs font-medium rounded-lg transition-all border border-amber-500/20"
                            >
                              <Unlock className="w-3 h-3" />
                              Unlock
                            </button>
                          ) : (
                            <span className="text-[#374151] text-xs">—</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Unlock modal */}
      <Modal
        open={!!unlockModal}
        onClose={() => { setUnlockModal(null); setUnlockReason(''); }}
        title="Unlock Goal"
        subtitle={unlockModal?.title}
        size="md"
        footer={
          <div className="flex justify-end gap-3">
            <button onClick={() => setUnlockModal(null)} className="px-4 py-2 text-sm text-[#9CA3AF] hover:text-white">Cancel</button>
            <button
              onClick={handleUnlock}
              disabled={submitting || !unlockReason.trim()}
              className="px-4 py-2 text-sm bg-amber-600 hover:bg-amber-500 text-white rounded-lg transition-all disabled:opacity-50"
            >
              {submitting ? 'Unlocking...' : 'Unlock Goal'}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-4 text-sm">
            <p className="text-amber-300 font-medium mb-1">This action will unlock and return the goal for rework</p>
            <p className="text-amber-400/60 text-xs">The employee and manager will be notified. A full audit trail will be recorded.</p>
          </div>
          <div>
            <label className="block text-[#9CA3AF] text-sm mb-1.5">Reason for Unlock (required)</label>
            <textarea
              value={unlockReason}
              onChange={(e) => setUnlockReason(e.target.value)}
              rows={3}
              placeholder="Describe why this goal needs to be unlocked..."
              className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-4 py-2.5 text-white placeholder-[#4B5563] text-sm focus:outline-none focus:border-blue-500/50 resize-none"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
