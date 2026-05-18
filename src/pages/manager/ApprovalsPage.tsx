import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import type { Goal, Profile } from '../../lib/database.types';
import { getUomLabel, createAuditLog, createNotification } from '../../lib/utils';
import { useToast } from '../../components/ui/Toast';
import Modal from '../../components/ui/Modal';
import { CheckCircle, XCircle, RotateCcw, ChevronDown, ChevronUp } from 'lucide-react';

export default function ApprovalsPage() {
  const { profile } = useAuth();
  const toast = useToast();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedEmployee, setExpandedEmployee] = useState<string | null>(null);
  const [selectedGoal, setSelectedGoal] = useState<Goal | null>(null);
  const [actionType, setActionType] = useState<'approve' | 'reject' | 'rework' | null>(null);
  const [notes, setNotes] = useState('');
  const [editWeightage, setEditWeightage] = useState('');
  const [editTarget, setEditTarget] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchGoals = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    const { data } = await supabase
      .from('goals')
      .select('*, employee:profiles!goals_employee_id_fkey(*, department:departments(*)), thrust_area:thrust_areas(*)')
      .eq('manager_id', profile.id)
      .in('status', ['submitted', 'under_review'])
      .order('created_at', { ascending: false });
    setGoals(data ?? []);
    setLoading(false);
  }, [profile]);

  useEffect(() => { fetchGoals(); }, [fetchGoals]);

  const openAction = (goal: Goal, action: 'approve' | 'reject' | 'rework') => {
    setSelectedGoal(goal);
    setActionType(action);
    setNotes('');
    setEditWeightage(goal.weightage.toString());
    setEditTarget(goal.target_value?.toString() ?? '');
  };

  const handleAction = async () => {
    if (!profile || !selectedGoal || !actionType) return;
    setSubmitting(true);

    const statusMap = { approve: 'approved', reject: 'rejected', rework: 'rework' } as const;
    const newStatus = statusMap[actionType];

    const updatePayload: Partial<Goal> = {
      status: newStatus,
      manager_notes: notes,
    };

    if (actionType === 'reject') updatePayload.rejection_reason = notes;
    if (actionType === 'approve') {
      updatePayload.is_locked = true;
      // Allow inline edit of target/weightage
      if (editWeightage) updatePayload.weightage = parseFloat(editWeightage);
      if (editTarget) updatePayload.target_value = parseFloat(editTarget);
    }

    const { error } = await supabase.from('goals').update(updatePayload).eq('id', selectedGoal.id);
    if (error) { toast('error', 'Action failed', error.message); setSubmitting(false); return; }

    // Notify employee
    const messages = {
      approve: { title: 'Goal Approved', msg: `Your goal "${selectedGoal.title}" has been approved and locked.`, type: 'success' },
      reject: { title: 'Goal Rejected', msg: `Your goal "${selectedGoal.title}" was rejected. Reason: ${notes}`, type: 'error' },
      rework: { title: 'Goal Returned for Rework', msg: `Your goal "${selectedGoal.title}" needs revision. Feedback: ${notes}`, type: 'warning' },
    };
    const { title, msg, type } = messages[actionType];
    await createNotification(selectedGoal.employee_id, title, msg, type);
    await createAuditLog('goals', selectedGoal.id, actionType === 'approve' ? 'approved' : actionType === 'reject' ? 'rejected' : 'returned', profile.id, `Goal ${actionType}d by manager`, { status: selectedGoal.status }, { status: newStatus, notes });

    toast('success', `Goal ${actionType}d successfully`);
    setSubmitting(false);
    setActionType(null);
    setSelectedGoal(null);
    fetchGoals();
  };

  // Group by employee
  const byEmployee = goals.reduce<Record<string, { emp: Profile; goals: Goal[] }>>((acc, goal) => {
    const emp = goal.employee as Profile | undefined;
    if (!emp) return acc;
    if (!acc[emp.id]) acc[emp.id] = { emp, goals: [] };
    acc[emp.id].goals.push(goal);
    return acc;
  }, {});

  const totalWeightByEmployee = (empGoals: Goal[]) => empGoals.reduce((s, g) => s + g.weightage, 0);

  return (
    <div className="p-6 max-w-[1400px] space-y-4">
      {loading ? (
        <div className="text-[#4B5563] text-sm">Loading pending submissions...</div>
      ) : Object.keys(byEmployee).length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center bg-[#141417] border border-white/[0.06] rounded-xl">
          <CheckCircle className="w-12 h-12 text-emerald-400/30 mb-3" />
          <p className="text-white font-medium mb-1">All caught up!</p>
          <p className="text-[#4B5563] text-sm">No pending goal submissions to review.</p>
        </div>
      ) : (
        Object.values(byEmployee).map(({ emp, goals: empGoals }) => {
          const isExpanded = expandedEmployee === emp.id;
          const totalW = totalWeightByEmployee(empGoals);
          return (
            <div key={emp.id} className="bg-[#141417] border border-white/[0.06] rounded-xl overflow-hidden">
              {/* Employee header */}
              <button
                onClick={() => setExpandedEmployee(isExpanded ? null : emp.id)}
                className="w-full flex items-center justify-between px-5 py-4 hover:bg-white/[0.02] transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 text-xs font-bold">
                    {emp.full_name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)}
                  </div>
                  <div className="text-left">
                    <p className="text-white text-sm font-medium">{emp.full_name}</p>
                    <p className="text-[#4B5563] text-xs">{emp.designation ?? 'Employee'} · {(emp.department as { name?: string } | undefined)?.name ?? ''}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-white text-sm font-medium">{empGoals.length} goal{empGoals.length > 1 ? 's' : ''}</p>
                    <p className={`text-xs ${totalW === 100 ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {totalW}% / 100%
                    </p>
                  </div>
                  {isExpanded ? <ChevronUp className="w-4 h-4 text-[#6B7280]" /> : <ChevronDown className="w-4 h-4 text-[#6B7280]" />}
                </div>
              </button>

              {/* Validation warning */}
              {isExpanded && totalW !== 100 && (
                <div className="mx-5 mb-3 bg-amber-500/10 border border-amber-500/20 rounded-lg px-4 py-2.5">
                  <p className="text-amber-300 text-xs">Total weightage is {totalW}%. Must equal 100% before approval.</p>
                </div>
              )}

              {/* Goals table */}
              {isExpanded && (
                <div className="border-t border-white/[0.06]">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-white/[0.02] text-[#4B5563] text-xs">
                        <th className="text-left px-5 py-3 font-medium">Goal Title</th>
                        <th className="text-left px-3 py-3 font-medium">Thrust Area</th>
                        <th className="text-left px-3 py-3 font-medium">UoM</th>
                        <th className="text-left px-3 py-3 font-medium">Target</th>
                        <th className="text-center px-3 py-3 font-medium">Weight</th>
                        <th className="text-right px-5 py-3 font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.04]">
                      {empGoals.map((goal) => (
                        <tr key={goal.id} className="hover:bg-white/[0.02] transition-colors">
                          <td className="px-5 py-4">
                            <p className="text-white text-sm font-medium">{goal.title}</p>
                            {goal.description && (
                              <p className="text-[#4B5563] text-xs mt-0.5 max-w-xs line-clamp-1">{goal.description}</p>
                            )}
                          </td>
                          <td className="px-3 py-4 text-[#9CA3AF] text-xs">{goal.thrust_area?.name ?? '—'}</td>
                          <td className="px-3 py-4 text-[#9CA3AF] text-xs">{getUomLabel(goal.uom).split(' (')[0]}</td>
                          <td className="px-3 py-4 text-[#9CA3AF] text-xs">
                            {goal.target_value?.toLocaleString() ?? goal.target_date ?? '—'}
                          </td>
                          <td className="px-3 py-4 text-center">
                            <span className="text-white text-sm font-mono">{goal.weightage}%</span>
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => openAction(goal, 'rework')}
                                className="p-1.5 rounded-lg text-[#6B7280] hover:text-amber-400 hover:bg-amber-400/10 transition-all"
                                title="Return for rework"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => openAction(goal, 'reject')}
                                className="p-1.5 rounded-lg text-[#6B7280] hover:text-red-400 hover:bg-red-400/10 transition-all"
                                title="Reject"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => openAction(goal, 'approve')}
                                disabled={totalW !== 100}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-400 text-xs font-medium rounded-lg transition-all border border-emerald-600/30 disabled:opacity-40 disabled:cursor-not-allowed"
                                title={totalW !== 100 ? 'Total weightage must be 100%' : 'Approve'}
                              >
                                <CheckCircle className="w-3.5 h-3.5" />
                                Approve
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })
      )}

      {/* Action modal */}
      <Modal
        open={!!actionType}
        onClose={() => { setActionType(null); setSelectedGoal(null); }}
        title={actionType === 'approve' ? 'Approve Goal' : actionType === 'reject' ? 'Reject Goal' : 'Return for Rework'}
        subtitle={selectedGoal?.title ?? ''}
        size="md"
        footer={
          <div className="flex justify-end gap-3">
            <button onClick={() => setActionType(null)} className="px-4 py-2 text-sm text-[#9CA3AF] hover:text-white">Cancel</button>
            <button
              onClick={handleAction}
              disabled={submitting || (['reject', 'rework'].includes(actionType ?? '') && !notes)}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-all disabled:opacity-50 ${
                actionType === 'approve' ? 'bg-emerald-600 hover:bg-emerald-500 text-white' :
                actionType === 'reject' ? 'bg-red-600 hover:bg-red-500 text-white' :
                'bg-amber-600 hover:bg-amber-500 text-white'
              }`}
            >
              {submitting ? 'Processing...' : actionType === 'approve' ? 'Confirm Approve' : actionType === 'reject' ? 'Confirm Reject' : 'Return Goal'}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          {actionType === 'approve' && (
            <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-4 text-sm">
              <p className="text-emerald-300 font-medium mb-1">Approval will lock this goal</p>
              <p className="text-emerald-400/60 text-xs">Once approved, the goal cannot be edited without Admin intervention. You may adjust target and weightage below before approving.</p>
            </div>
          )}

          {actionType === 'approve' && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[#9CA3AF] text-sm mb-1.5">Target Value (editable)</label>
                <input
                  type="number"
                  value={editTarget}
                  onChange={(e) => setEditTarget(e.target.value)}
                  className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500/50"
                />
              </div>
              <div>
                <label className="block text-[#9CA3AF] text-sm mb-1.5">Weightage % (editable)</label>
                <input
                  type="number"
                  min="10"
                  max="100"
                  value={editWeightage}
                  onChange={(e) => setEditWeightage(e.target.value)}
                  className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500/50"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[#9CA3AF] text-sm mb-1.5">
              {actionType === 'approve' ? 'Approval Notes (optional)' : 'Reason (required)'}
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder={
                actionType === 'approve' ? 'Add any comments for the employee...' :
                actionType === 'reject' ? 'Explain why this goal is being rejected...' :
                'Describe what needs to be revised...'
              }
              className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-4 py-2.5 text-white placeholder-[#4B5563] text-sm focus:outline-none focus:border-blue-500/50 resize-none"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
