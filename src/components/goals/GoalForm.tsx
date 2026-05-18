import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import Modal from '../ui/Modal';
import { useToast } from '../ui/Toast';
import type { Goal, ThrustArea, GoalCycle, UomType } from '../../lib/database.types';
import { getUomLabel, createAuditLog, createNotification } from '../../lib/utils';
import { Info, Lock } from 'lucide-react';

interface GoalFormProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  editGoal?: Goal | null;
  existingGoals?: Goal[];
}

const UOM_OPTIONS: UomType[] = ['numeric_min', 'numeric_max', 'timeline', 'zero_based'];

export default function GoalForm({ open, onClose, onSaved, editGoal, existingGoals = [] }: GoalFormProps) {
  const { profile } = useAuth();
  const toast = useToast();
  const [thrustAreas, setThrustAreas] = useState<ThrustArea[]>([]);
  const [cycle, setCycle] = useState<GoalCycle | null>(null);
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    title: '',
    description: '',
    thrust_area_id: '',
    uom: 'numeric_min' as UomType,
    target_value: '',
    target_date: '',
    weightage: '10',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    supabase.from('thrust_areas').select('*').eq('is_active', true).then(({ data }) => setThrustAreas(data ?? []));
    supabase.from('goal_cycles').select('*').eq('is_active', true).maybeSingle().then(({ data }) => setCycle(data));
  }, []);

  useEffect(() => {
    if (editGoal) {
      setForm({
        title: editGoal.title,
        description: editGoal.description,
        thrust_area_id: editGoal.thrust_area_id ?? '',
        uom: editGoal.uom,
        target_value: editGoal.target_value?.toString() ?? '',
        target_date: editGoal.target_date ?? '',
        weightage: editGoal.weightage.toString(),
      });
    } else {
      setForm({ title: '', description: '', thrust_area_id: '', uom: 'numeric_min', target_value: '', target_date: '', weightage: '10' });
    }
    setErrors({});
  }, [editGoal, open]);

  const currentTotalWeight = existingGoals
    .filter((g) => g.id !== editGoal?.id)
    .reduce((sum, g) => sum + g.weightage, 0);

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!form.title.trim()) errs.title = 'Goal title is required';
    if (!form.thrust_area_id) errs.thrust_area_id = 'Select a thrust area';
    const w = parseFloat(form.weightage);
    if (isNaN(w) || w < 10) errs.weightage = 'Minimum weightage is 10%';
    if (w > 100) errs.weightage = 'Maximum weightage is 100%';
    const newTotal = currentTotalWeight + w;
    if (newTotal > 100) errs.weightage = `Total weightage would exceed 100% (current: ${currentTotalWeight}%, adding: ${w}%)`;
    if (form.uom !== 'zero_based' && form.uom !== 'timeline' && !form.target_value) errs.target_value = 'Target value is required';
    if (form.uom === 'timeline' && !form.target_date) errs.target_date = 'Target date is required';
    if (!editGoal && existingGoals.filter((g) => g.status !== 'rejected').length >= 8) errs.general = 'Maximum of 8 goals allowed per employee';
    return errs;
  };

  const handleSubmit = async (asDraft: boolean) => {
    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }

    if (!profile || !cycle) return;
    setLoading(true);

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      thrust_area_id: form.thrust_area_id || null,
      uom: form.uom,
      target_value: form.target_value ? parseFloat(form.target_value) : null,
      target_date: form.target_date || null,
      weightage: parseFloat(form.weightage),
      status: asDraft ? 'draft' : 'submitted',
      employee_id: profile.id,
      manager_id: profile.manager_id,
      cycle_id: cycle.id,
    };

    let goalId = editGoal?.id;

    if (editGoal) {
      const { error } = await supabase.from('goals').update(payload).eq('id', editGoal.id);
      if (error) { toast('error', 'Failed to save goal', error.message); setLoading(false); return; }
      await createAuditLog('goals', editGoal.id, 'updated', profile.id, `Goal "${payload.title}" updated`, undefined, payload as Record<string, unknown>);
    } else {
      const { data, error } = await supabase.from('goals').insert(payload).select().maybeSingle();
      if (error) { toast('error', 'Failed to create goal', error.message); setLoading(false); return; }
      goalId = data?.id;
      if (goalId) {
        await createAuditLog('goals', goalId, 'created', profile.id, `Goal "${payload.title}" created`);
      }
    }

    if (!asDraft && goalId && profile.manager_id) {
      await createNotification(
        profile.manager_id,
        'New Goal Submission',
        `${profile.full_name} has submitted goals for your review.`,
        'info'
      );
      if (goalId) {
        await createAuditLog('goals', goalId, 'submitted', profile.id, `Goal submitted for approval`);
      }
    }

    toast('success', asDraft ? 'Goal saved as draft' : 'Goals submitted for approval');
    setLoading(false);
    onSaved();
    onClose();
  };

  const isSharedReadOnly = editGoal?.is_shared && editGoal?.shared_by !== profile?.id;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editGoal ? 'Edit Goal' : 'Create New Goal'}
      subtitle={editGoal ? 'Update goal details below' : 'Define your goal details and targets'}
      size="xl"
      footer={
        <div className="flex items-center justify-between">
          <div className="text-xs text-[#6B7280]">
            Weightage used: <span className={currentTotalWeight > 90 ? 'text-amber-400' : 'text-white'}>{currentTotalWeight}%</span> / 100%
          </div>
          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2 text-sm text-[#9CA3AF] hover:text-white transition-colors">Cancel</button>
            {!isSharedReadOnly && (
              <>
                <button
                  onClick={() => handleSubmit(true)}
                  disabled={loading}
                  className="px-4 py-2 text-sm bg-white/[0.06] hover:bg-white/[0.1] text-white rounded-lg transition-all disabled:opacity-50"
                >
                  Save Draft
                </button>
                <button
                  onClick={() => handleSubmit(false)}
                  disabled={loading}
                  className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-all disabled:opacity-50"
                >
                  {loading ? 'Submitting...' : 'Submit for Approval'}
                </button>
              </>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {isSharedReadOnly && (
          <div className="flex items-center gap-2 bg-amber-500/10 border border-amber-500/20 rounded-lg px-4 py-3">
            <Lock className="w-4 h-4 text-amber-400 flex-shrink-0" />
            <p className="text-amber-300 text-sm">This is a shared goal. You can only edit the weightage.</p>
          </div>
        )}

        {errors.general && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-3">
            <p className="text-red-400 text-sm">{errors.general}</p>
          </div>
        )}

        {/* Title */}
        <div>
          <label className="block text-[#9CA3AF] text-sm mb-1.5">Goal Title <span className="text-red-400">*</span></label>
          <input
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            disabled={isSharedReadOnly}
            placeholder="e.g., Increase Sales Revenue by 20%"
            className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-4 py-2.5 text-white placeholder-[#4B5563] text-sm focus:outline-none focus:border-blue-500/50 transition-all disabled:opacity-50"
          />
          {errors.title && <p className="text-red-400 text-xs mt-1">{errors.title}</p>}
        </div>

        {/* Description */}
        <div>
          <label className="block text-[#9CA3AF] text-sm mb-1.5">Description</label>
          <textarea
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            disabled={isSharedReadOnly}
            placeholder="Describe the goal, context, and expected outcomes..."
            rows={3}
            className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-4 py-2.5 text-white placeholder-[#4B5563] text-sm focus:outline-none focus:border-blue-500/50 transition-all resize-none disabled:opacity-50"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          {/* Thrust Area */}
          <div>
            <label className="block text-[#9CA3AF] text-sm mb-1.5">Thrust Area <span className="text-red-400">*</span></label>
            <select
              value={form.thrust_area_id}
              onChange={(e) => setForm({ ...form, thrust_area_id: e.target.value })}
              disabled={isSharedReadOnly}
              className="w-full bg-[#0D0D0F] border border-white/[0.08] rounded-lg px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500/50 transition-all disabled:opacity-50"
            >
              <option value="">Select thrust area</option>
              {thrustAreas.map((ta) => (
                <option key={ta.id} value={ta.id}>{ta.name}</option>
              ))}
            </select>
            {errors.thrust_area_id && <p className="text-red-400 text-xs mt-1">{errors.thrust_area_id}</p>}
          </div>

          {/* UoM */}
          <div>
            <label className="block text-[#9CA3AF] text-sm mb-1.5">Unit of Measurement <span className="text-red-400">*</span></label>
            <select
              value={form.uom}
              onChange={(e) => setForm({ ...form, uom: e.target.value as UomType })}
              disabled={isSharedReadOnly}
              className="w-full bg-[#0D0D0F] border border-white/[0.08] rounded-lg px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500/50 transition-all disabled:opacity-50"
            >
              {UOM_OPTIONS.map((u) => (
                <option key={u} value={u}>{getUomLabel(u)}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          {/* Target Value */}
          {form.uom !== 'timeline' && form.uom !== 'zero_based' && (
            <div>
              <label className="block text-[#9CA3AF] text-sm mb-1.5">
                Target Value <span className="text-red-400">*</span>
                <span className="text-[#4B5563] ml-1">({form.uom === 'numeric_min' ? 'higher = better' : 'lower = better'})</span>
              </label>
              <input
                type="number"
                value={form.target_value}
                onChange={(e) => setForm({ ...form, target_value: e.target.value })}
                disabled={isSharedReadOnly}
                placeholder="e.g., 1000000"
                className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-4 py-2.5 text-white placeholder-[#4B5563] text-sm focus:outline-none focus:border-blue-500/50 transition-all disabled:opacity-50"
              />
              {errors.target_value && <p className="text-red-400 text-xs mt-1">{errors.target_value}</p>}
            </div>
          )}

          {/* Target Date */}
          {(form.uom === 'timeline') && (
            <div>
              <label className="block text-[#9CA3AF] text-sm mb-1.5">Target Completion Date <span className="text-red-400">*</span></label>
              <input
                type="date"
                value={form.target_date}
                onChange={(e) => setForm({ ...form, target_date: e.target.value })}
                disabled={isSharedReadOnly}
                className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500/50 transition-all disabled:opacity-50"
              />
              {errors.target_date && <p className="text-red-400 text-xs mt-1">{errors.target_date}</p>}
            </div>
          )}

          {/* Weightage */}
          <div>
            <label className="block text-[#9CA3AF] text-sm mb-1.5">
              Weightage (%) <span className="text-red-400">*</span>
              <span className="text-[#4B5563] ml-1">min 10%</span>
            </label>
            <input
              type="number"
              min="10"
              max="100"
              step="5"
              value={form.weightage}
              onChange={(e) => setForm({ ...form, weightage: e.target.value })}
              className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-4 py-2.5 text-white placeholder-[#4B5563] text-sm focus:outline-none focus:border-blue-500/50 transition-all"
            />
            {errors.weightage && <p className="text-red-400 text-xs mt-1">{errors.weightage}</p>}
          </div>
        </div>

        {/* UoM explanation */}
        {form.uom === 'zero_based' && (
          <div className="flex items-start gap-2 bg-blue-500/5 border border-blue-500/20 rounded-lg px-4 py-3">
            <Info className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
            <p className="text-blue-300 text-xs">Zero-based metric: If actual achievement = 0, progress = 100%. Any non-zero value = 0% progress. Use for safety incidents, errors, defects, etc.</p>
          </div>
        )}
      </div>
    </Modal>
  );
}
