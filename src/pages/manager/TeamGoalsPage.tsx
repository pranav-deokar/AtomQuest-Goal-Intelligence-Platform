import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import type { Goal, Profile, GoalCheckin } from '../../lib/database.types';
import { computeProgress, getStatusLabel, getStatusColor, getCheckinPeriodLabel, formatDate, createNotification } from '../../lib/utils';
import { useToast } from '../../components/ui/Toast';
import Modal from '../../components/ui/Modal';
import ProgressBar from '../../components/ui/ProgressBar';
import { Badge } from '../../components/ui/Badge';
import { MessageSquare, Users, Search } from 'lucide-react';

export default function TeamGoalsPage() {
  const { profile } = useAuth();
  const toast = useToast();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [checkinModal, setCheckinModal] = useState<{ goal: Goal; checkin: GoalCheckin } | null>(null);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchData = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    const { data } = await supabase
      .from('goals')
      .select('*, employee:profiles!goals_employee_id_fkey(*), thrust_area:thrust_areas(*), checkins:goal_checkins(*, comments:checkin_comments(*, author:profiles(*)))')
      .eq('manager_id', profile.id)
      .order('created_at', { ascending: false });
    setGoals(data ?? []);
    setLoading(false);
  }, [profile]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const submitComment = async () => {
    if (!profile || !checkinModal || !comment.trim()) return;
    setSubmitting(true);
    const { error } = await supabase.from('checkin_comments').insert({
      checkin_id: checkinModal.checkin.id,
      author_id: profile.id,
      comment: comment.trim(),
    });
    if (error) { toast('error', 'Failed to add comment'); setSubmitting(false); return; }
    await supabase.from('goal_checkins').update({ is_approved: true, approved_at: new Date().toISOString() }).eq('id', checkinModal.checkin.id);
    await createNotification(checkinModal.goal.employee_id, 'Check-in Reviewed', `Your ${getCheckinPeriodLabel(checkinModal.checkin.period)} has been reviewed by your manager.`, 'success');
    toast('success', 'Comment added and check-in reviewed');
    setSubmitting(false);
    setComment('');
    setCheckinModal(null);
    fetchData();
  };

  const filtered = goals.filter((g) => {
    const matchSearch = !search || g.title.toLowerCase().includes(search.toLowerCase()) ||
      (g.employee as Profile | undefined)?.full_name.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === 'all' || g.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const statusCounts = {
    all: goals.length,
    approved: goals.filter((g) => g.status === 'approved').length,
    submitted: goals.filter((g) => ['submitted', 'under_review'].includes(g.status)).length,
    draft: goals.filter((g) => g.status === 'draft').length,
  };

  return (
    <div className="p-6 max-w-[1400px] space-y-5">
      {/* Filters */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4B5563]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search goals or employees..."
            className="w-full bg-[#141417] border border-white/[0.08] rounded-lg pl-9 pr-4 py-2 text-white placeholder-[#4B5563] text-sm focus:outline-none focus:border-blue-500/50"
          />
        </div>
        <div className="flex items-center gap-1">
          {Object.entries(statusCounts).map(([key, count]) => (
            <button
              key={key}
              onClick={() => setStatusFilter(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${
                statusFilter === key
                  ? 'bg-blue-500/10 border-blue-500/30 text-blue-300'
                  : 'bg-[#141417] border-white/[0.06] text-[#6B7280] hover:text-white'
              }`}
            >
              {key.charAt(0).toUpperCase() + key.slice(1)} ({count})
            </button>
          ))}
        </div>
      </div>

      {/* Goals table */}
      {loading ? (
        <div className="text-[#4B5563] text-sm">Loading...</div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-[#141417] border border-white/[0.06] rounded-xl text-center">
          <Users className="w-10 h-10 text-[#374151] mb-3" />
          <p className="text-white font-medium mb-1">No goals found</p>
          <p className="text-[#4B5563] text-sm">Try adjusting your search or filters.</p>
        </div>
      ) : (
        <div className="bg-[#141417] border border-white/[0.06] rounded-xl overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-white/[0.02] text-[#4B5563] text-xs">
                <th className="text-left px-5 py-3 font-medium">Employee & Goal</th>
                <th className="text-left px-3 py-3 font-medium">Status</th>
                <th className="text-left px-3 py-3 font-medium">Progress</th>
                <th className="text-left px-3 py-3 font-medium">Last Update</th>
                <th className="text-right px-5 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {filtered.map((goal) => {
                const emp = goal.employee as Profile | undefined;
                const latestCheckin = goal.checkins?.[0];
                const progress = latestCheckin
                  ? computeProgress(goal.uom, goal.target_value, latestCheckin.actual_value, goal.target_date, latestCheckin.completion_date)
                  : 0;

                return (
                  <tr key={goal.id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="px-5 py-4">
                      <p className="text-[#6B7280] text-xs mb-0.5">{emp?.full_name ?? '—'}</p>
                      <p className="text-white text-sm font-medium">{goal.title}</p>
                      <p className="text-[#4B5563] text-xs mt-0.5">{goal.weightage}% · {goal.thrust_area?.name ?? ''}</p>
                    </td>
                    <td className="px-3 py-4">
                      <Badge className={getStatusColor(goal.status)}>{getStatusLabel(goal.status)}</Badge>
                    </td>
                    <td className="px-3 py-4">
                      {latestCheckin ? (
                        <div className="w-32">
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-[#4B5563]">Progress</span>
                            <span className="text-white">{progress.toFixed(0)}%</span>
                          </div>
                          <ProgressBar value={progress} size="sm" />
                        </div>
                      ) : (
                        <span className="text-[#374151] text-xs">No check-in</span>
                      )}
                    </td>
                    <td className="px-3 py-4 text-[#6B7280] text-xs">{formatDate(goal.updated_at)}</td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-2">
                        {latestCheckin && (
                          <button
                            onClick={() => setCheckinModal({ goal, checkin: latestCheckin })}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600/20 hover:bg-blue-600/40 text-blue-400 text-xs font-medium rounded-lg transition-all border border-blue-600/30"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            Review Check-in
                          </button>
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

      {/* Check-in review modal */}
      <Modal
        open={!!checkinModal}
        onClose={() => setCheckinModal(null)}
        title="Review Check-in"
        subtitle={checkinModal?.goal.title}
        size="lg"
        footer={
          <div className="flex justify-end gap-3">
            <button onClick={() => setCheckinModal(null)} className="px-4 py-2 text-sm text-[#9CA3AF] hover:text-white">Close</button>
            <button
              onClick={submitComment}
              disabled={submitting || !comment.trim()}
              className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-all disabled:opacity-50"
            >
              {submitting ? 'Saving...' : 'Add Comment & Approve'}
            </button>
          </div>
        }
      >
        {checkinModal && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div className="bg-white/[0.03] rounded-lg p-3 border border-white/[0.04]">
                <p className="text-[#4B5563] text-xs mb-1">Period</p>
                <p className="text-white font-medium">{getCheckinPeriodLabel(checkinModal.checkin.period)}</p>
              </div>
              <div className="bg-white/[0.03] rounded-lg p-3 border border-white/[0.04]">
                <p className="text-[#4B5563] text-xs mb-1">Planned</p>
                <p className="text-white font-medium">{checkinModal.checkin.planned_value ?? '—'}</p>
              </div>
              <div className="bg-white/[0.03] rounded-lg p-3 border border-white/[0.04]">
                <p className="text-[#4B5563] text-xs mb-1">Actual</p>
                <p className="text-white font-medium">{checkinModal.checkin.actual_value ?? '—'}</p>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[#4B5563]">Computed Progress</span>
                <span className="text-white font-medium">{checkinModal.checkin.computed_progress ?? 0}%</span>
              </div>
              <ProgressBar value={checkinModal.checkin.computed_progress ?? 0} size="md" />
            </div>

            {checkinModal.checkin.employee_notes && (
              <div className="bg-white/[0.03] rounded-lg p-4 border border-white/[0.04]">
                <p className="text-[#4B5563] text-xs mb-1.5">Employee Notes</p>
                <p className="text-[#9CA3AF] text-sm leading-relaxed">{checkinModal.checkin.employee_notes}</p>
              </div>
            )}

            {/* Existing comments */}
            {checkinModal.checkin.comments && checkinModal.checkin.comments.length > 0 && (
              <div>
                <p className="text-[#4B5563] text-xs uppercase tracking-wider mb-2">Previous Comments</p>
                <div className="space-y-2">
                  {checkinModal.checkin.comments.map((c) => (
                    <div key={c.id} className="bg-white/[0.03] rounded-lg p-3 border border-white/[0.04]">
                      <p className="text-[#6B7280] text-xs mb-1">{c.author?.full_name} · {formatDate(c.created_at)}</p>
                      <p className="text-[#9CA3AF] text-sm">{c.comment}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-[#9CA3AF] text-sm mb-1.5">Add Review Comment</label>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={3}
                placeholder="Add your structured feedback or observations..."
                className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-4 py-2.5 text-white placeholder-[#4B5563] text-sm focus:outline-none focus:border-blue-500/50 resize-none"
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
