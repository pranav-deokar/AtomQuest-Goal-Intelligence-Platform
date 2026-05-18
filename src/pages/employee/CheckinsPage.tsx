import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import type { Goal, GoalCheckin, CheckinPeriod } from '../../lib/database.types';
import { computeProgress, getCheckinPeriodLabel, getProgressStatusLabel, getProgressStatusColor, createAuditLog, createNotification } from '../../lib/utils';
import { useToast } from '../../components/ui/Toast';
import Modal from '../../components/ui/Modal';
import ProgressBar from '../../components/ui/ProgressBar';
import { CheckSquare, Plus, TrendingUp, Calendar, Lock } from 'lucide-react';

const PERIODS: CheckinPeriod[] = ['q1', 'q2', 'q3', 'q4_annual'];

export default function CheckinsPage() {
  const { profile } = useAuth();
  const toast = useToast();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [checkins, setCheckins] = useState<GoalCheckin[]>([]);
  const [loading, setLoading] = useState(true);
  const [activePeriod, setActivePeriod] = useState<CheckinPeriod>('q1');
  const [showModal, setShowModal] = useState(false);
  const [selectedGoal, setSelectedGoal] = useState<Goal | null>(null);
  const [editCheckin, setEditCheckin] = useState<GoalCheckin | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    planned_value: '',
    actual_value: '',
    completion_date: '',
    progress_status: 'not_started' as GoalCheckin['progress_status'],
    employee_notes: '',
  });

  const fetchData = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    const [{ data: goalsData }, { data: checkinsData }] = await Promise.all([
      supabase.from('goals').select('*, thrust_area:thrust_areas(*)').eq('employee_id', profile.id).eq('status', 'approved'),
      supabase.from('goal_checkins').select('*, comments:checkin_comments(*, author:profiles(*))').eq('employee_id', profile.id),
    ]);
    setGoals(goalsData ?? []);
    setCheckins(checkinsData ?? []);
    setLoading(false);
  }, [profile]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const openCheckin = (goal: Goal, existing?: GoalCheckin) => {
    setSelectedGoal(goal);
    setEditCheckin(existing ?? null);
    setForm({
      planned_value: existing?.planned_value?.toString() ?? '',
      actual_value: existing?.actual_value?.toString() ?? '',
      completion_date: existing?.completion_date ?? '',
      progress_status: existing?.progress_status ?? 'not_started',
      employee_notes: existing?.employee_notes ?? '',
    });
    setShowModal(true);
  };

  const handleSubmit = async () => {
    if (!profile || !selectedGoal) return;
    setSubmitting(true);

    const { data: cycle } = await supabase.from('goal_cycles').select('*').eq('is_active', true).maybeSingle();
    if (!cycle) { toast('error', 'No active cycle'); setSubmitting(false); return; }

    const actualVal = form.actual_value ? parseFloat(form.actual_value) : null;
    const plannedVal = form.planned_value ? parseFloat(form.planned_value) : null;
    const cp = computeProgress(selectedGoal.uom, selectedGoal.target_value, actualVal, selectedGoal.target_date, form.completion_date || null);

    const payload = {
      goal_id: selectedGoal.id,
      employee_id: profile.id,
      period: activePeriod,
      cycle_id: cycle.id,
      planned_value: plannedVal,
      actual_value: actualVal,
      completion_date: form.completion_date || null,
      progress_status: form.progress_status,
      computed_progress: cp,
      employee_notes: form.employee_notes,
      is_submitted: true,
      submitted_at: new Date().toISOString(),
    };

    if (editCheckin) {
      const { error } = await supabase.from('goal_checkins').update(payload).eq('id', editCheckin.id);
      if (error) { toast('error', 'Failed to update check-in', error.message); setSubmitting(false); return; }
    } else {
      const { error } = await supabase.from('goal_checkins').insert(payload);
      if (error) { toast('error', 'Failed to submit check-in', error.message); setSubmitting(false); return; }
    }

    if (selectedGoal.manager_id) {
      await createNotification(
        selectedGoal.manager_id,
        'Check-in Submitted',
        `${profile.full_name} submitted a ${getCheckinPeriodLabel(activePeriod)} update.`,
        'info'
      );
    }

    await createAuditLog('goal_checkins', selectedGoal.id, 'checkin_submitted', profile.id, `${getCheckinPeriodLabel(activePeriod)} check-in submitted`);

    toast('success', 'Check-in submitted successfully');
    setSubmitting(false);
    setShowModal(false);
    fetchData();
  };

  const periodCheckins = checkins.filter((c) => c.period === activePeriod);

  return (
    <div className="p-6 max-w-[1400px] space-y-6">
      {/* Period selector */}
      <div className="flex items-center gap-2">
        {PERIODS.map((p) => {
          const periodCheckinsCount = checkins.filter((c) => c.period === p).length;
          return (
            <button
              key={p}
              onClick={() => setActivePeriod(p)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all border ${
                activePeriod === p
                  ? 'bg-blue-500/10 border-blue-500/30 text-blue-300'
                  : 'bg-[#141417] border-white/[0.06] text-[#6B7280] hover:text-white hover:border-white/[0.12]'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              {getCheckinPeriodLabel(p)}
              {periodCheckinsCount > 0 && (
                <span className="text-[10px] bg-emerald-400/20 text-emerald-400 rounded-full px-1.5 py-0.5">
                  {periodCheckinsCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Goals list with check-in status */}
      {loading ? (
        <div className="text-[#4B5563] text-sm">Loading...</div>
      ) : goals.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center bg-[#141417] border border-white/[0.06] rounded-xl">
          <Lock className="w-10 h-10 text-[#374151] mb-3" />
          <p className="text-white font-medium mb-1">No approved goals yet</p>
          <p className="text-[#4B5563] text-sm">Goals must be approved before check-ins can be submitted.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {goals.map((goal) => {
            const existing = periodCheckins.find((c) => c.goal_id === goal.id);
            const progress = existing
              ? computeProgress(goal.uom, goal.target_value, existing.actual_value, goal.target_date, existing.completion_date)
              : 0;

            return (
              <div key={goal.id} className="bg-[#141417] border border-white/[0.06] rounded-xl p-5 hover:border-white/[0.12] transition-all">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1.5">
                      {goal.thrust_area && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.06] text-[#9CA3AF]">
                          {goal.thrust_area.name}
                        </span>
                      )}
                      <span className="text-[#6B7280] text-xs">{goal.weightage}% weight</span>
                    </div>
                    <h3 className="text-white font-medium text-sm mb-1">{goal.title}</h3>
                    {goal.target_value && (
                      <p className="text-[#4B5563] text-xs">Target: {goal.target_value.toLocaleString()}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-3 flex-shrink-0">
                    {existing ? (
                      <div className="text-right">
                        <p className="text-white font-bold text-lg">{progress.toFixed(0)}%</p>
                        <span className={`text-xs px-2 py-0.5 rounded-full border ${getProgressStatusColor(existing.progress_status)}`}>
                          {getProgressStatusLabel(existing.progress_status)}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[#4B5563] text-xs">Not submitted</span>
                    )}
                    <button
                      onClick={() => openCheckin(goal, existing)}
                      className="flex items-center gap-1.5 px-3 py-2 bg-blue-600/20 hover:bg-blue-600/40 text-blue-400 text-xs font-medium rounded-lg transition-all border border-blue-600/30"
                    >
                      {existing ? <TrendingUp className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                      {existing ? 'Update' : 'Submit'}
                    </button>
                  </div>
                </div>

                {existing && (
                  <div className="mt-4 pt-4 border-t border-white/[0.04] grid grid-cols-3 gap-4">
                    <div>
                      <p className="text-[#4B5563] text-xs mb-1">Planned</p>
                      <p className="text-white text-sm font-medium">{existing.planned_value ?? '—'}</p>
                    </div>
                    <div>
                      <p className="text-[#4B5563] text-xs mb-1">Actual</p>
                      <p className="text-white text-sm font-medium">{existing.actual_value ?? '—'}</p>
                    </div>
                    <div>
                      <p className="text-[#4B5563] text-xs mb-1">Progress</p>
                      <ProgressBar value={progress} size="sm" showLabel className="mt-1.5" />
                    </div>
                    {existing.employee_notes && (
                      <div className="col-span-3">
                        <p className="text-[#4B5563] text-xs mb-1">Notes</p>
                        <p className="text-[#9CA3AF] text-xs leading-relaxed">{existing.employee_notes}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Check-in modal */}
      <Modal
        open={showModal}
        onClose={() => setShowModal(false)}
        title={`${getCheckinPeriodLabel(activePeriod)} — ${selectedGoal?.title ?? ''}`}
        subtitle="Log your planned vs actual achievement"
        size="lg"
        footer={
          <div className="flex justify-end gap-3">
            <button onClick={() => setShowModal(false)} className="px-4 py-2 text-sm text-[#9CA3AF] hover:text-white transition-colors">Cancel</button>
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-all disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Check-in'}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          {selectedGoal && (
            <div className="bg-white/[0.03] border border-white/[0.06] rounded-lg p-4 text-sm">
              <p className="text-[#6B7280] text-xs mb-1">Goal</p>
              <p className="text-white font-medium">{selectedGoal.title}</p>
              {selectedGoal.target_value && (
                <p className="text-[#4B5563] text-xs mt-1">Annual Target: {selectedGoal.target_value.toLocaleString()}</p>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            {selectedGoal?.uom !== 'zero_based' && selectedGoal?.uom !== 'timeline' && (
              <>
                <div>
                  <label className="block text-[#9CA3AF] text-sm mb-1.5">Planned Achievement</label>
                  <input
                    type="number"
                    value={form.planned_value}
                    onChange={(e) => setForm({ ...form, planned_value: e.target.value })}
                    placeholder="e.g., 500000"
                    className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-4 py-2.5 text-white placeholder-[#4B5563] text-sm focus:outline-none focus:border-blue-500/50 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-[#9CA3AF] text-sm mb-1.5">Actual Achievement</label>
                  <input
                    type="number"
                    value={form.actual_value}
                    onChange={(e) => setForm({ ...form, actual_value: e.target.value })}
                    placeholder="e.g., 450000"
                    className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-4 py-2.5 text-white placeholder-[#4B5563] text-sm focus:outline-none focus:border-blue-500/50 transition-all"
                  />
                </div>
              </>
            )}
            {selectedGoal?.uom === 'zero_based' && (
              <div className="col-span-2">
                <label className="block text-[#9CA3AF] text-sm mb-1.5">Actual Incidents / Occurrences</label>
                <input
                  type="number"
                  min="0"
                  value={form.actual_value}
                  onChange={(e) => setForm({ ...form, actual_value: e.target.value })}
                  placeholder="0 = success"
                  className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-4 py-2.5 text-white placeholder-[#4B5563] text-sm focus:outline-none focus:border-blue-500/50 transition-all"
                />
              </div>
            )}
            {selectedGoal?.uom === 'timeline' && (
              <div className="col-span-2">
                <label className="block text-[#9CA3AF] text-sm mb-1.5">Actual Completion Date</label>
                <input
                  type="date"
                  value={form.completion_date}
                  onChange={(e) => setForm({ ...form, completion_date: e.target.value })}
                  className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500/50 transition-all"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-[#9CA3AF] text-sm mb-1.5">Progress Status</label>
            <div className="grid grid-cols-3 gap-2">
              {(['not_started', 'on_track', 'at_risk', 'completed', 'missed'] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setForm({ ...form, progress_status: s })}
                  className={`px-3 py-2 rounded-lg text-xs font-medium transition-all border ${
                    form.progress_status === s
                      ? `${getProgressStatusColor(s)} border-current/30`
                      : 'bg-white/[0.03] border-white/[0.06] text-[#6B7280] hover:text-white'
                  }`}
                >
                  {getProgressStatusLabel(s)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[#9CA3AF] text-sm mb-1.5">Notes / Comments</label>
            <textarea
              value={form.employee_notes}
              onChange={(e) => setForm({ ...form, employee_notes: e.target.value })}
              rows={3}
              placeholder="Add context, blockers, or plans for next period..."
              className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-4 py-2.5 text-white placeholder-[#4B5563] text-sm focus:outline-none focus:border-blue-500/50 transition-all resize-none"
            />
          </div>

          {/* Live progress preview */}
          {selectedGoal && form.actual_value && (
            <div className="bg-blue-500/5 border border-blue-500/20 rounded-lg px-4 py-3">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <CheckSquare className="w-3.5 h-3.5 text-blue-400" />
                  <span className="text-blue-300 text-xs font-medium">Computed Progress</span>
                </div>
                <span className="text-white font-bold text-sm">
                  {computeProgress(
                    selectedGoal.uom,
                    selectedGoal.target_value,
                    parseFloat(form.actual_value),
                    selectedGoal.target_date,
                    form.completion_date || null
                  ).toFixed(1)}%
                </span>
              </div>
              <ProgressBar
                value={computeProgress(
                  selectedGoal.uom,
                  selectedGoal.target_value,
                  parseFloat(form.actual_value),
                  selectedGoal.target_date,
                  form.completion_date || null
                )}
                size="sm"
              />
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
