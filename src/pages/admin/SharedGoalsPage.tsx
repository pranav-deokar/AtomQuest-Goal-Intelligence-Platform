import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import type { Profile, ThrustArea, GoalCycle, UomType } from '../../lib/database.types';
import { getUomLabel, createAuditLog, createNotification } from '../../lib/utils';
import { useToast } from '../../components/ui/Toast';
import Modal from '../../components/ui/Modal';
import { Share2, Zap } from 'lucide-react';

export default function SharedGoalsPage() {
  const { profile } = useAuth();
  const toast = useToast();
  const [employees, setEmployees] = useState<Profile[]>([]);
  const [thrustAreas, setThrustAreas] = useState<ThrustArea[]>([]);
  const [cycle, setCycle] = useState<GoalCycle | null>(null);
  const [sharedGoals, setSharedGoals] = useState<{ id: string; title: string; employee_name: string; created_at: string }[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [selectedEmployees, setSelectedEmployees] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    title: '',
    description: '',
    thrust_area_id: '',
    uom: 'numeric_min' as UomType,
    target_value: '',
    target_date: '',
    weightage: '10',
  });

  const fetchData = useCallback(async () => {
    const [{ data: empsData }, { data: taData }, { data: cycleData }, { data: sharedData }] = await Promise.all([
      supabase.from('profiles').select('*, department:departments(name)').eq('role', 'employee').eq('is_active', true),
      supabase.from('thrust_areas').select('*').eq('is_active', true),
      supabase.from('goal_cycles').select('*').eq('is_active', true).maybeSingle(),
      supabase.from('goals').select('id, title, created_at, employee:profiles!goals_employee_id_fkey(full_name)').eq('is_shared', true).order('created_at', { ascending: false }),
    ]);
    setEmployees(empsData ?? []);
    setThrustAreas(taData ?? []);
    setCycle(cycleData);
    setSharedGoals(
      (sharedData ?? []).map((g) => ({
        id: g.id,
        title: g.title,
        employee_name: (g.employee as { full_name?: string } | null)?.full_name ?? '—',
        created_at: g.created_at,
      }))
    );
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const toggleEmployee = (id: string) => {
    setSelectedEmployees((prev) => prev.includes(id) ? prev.filter((e) => e !== id) : [...prev, id]);
  };

  const handlePush = async () => {
    if (!profile || !cycle || selectedEmployees.length === 0 || !form.title.trim()) return;
    setSubmitting(true);

    const goalPayload = {
      title: form.title.trim(),
      description: form.description.trim(),
      thrust_area_id: form.thrust_area_id || null,
      uom: form.uom,
      target_value: form.target_value ? parseFloat(form.target_value) : null,
      target_date: form.target_date || null,
      is_shared: true,
      shared_by: profile.id,
      status: 'approved' as const,
      is_locked: true,
      cycle_id: cycle.id,
    };

    for (const empId of selectedEmployees) {
      const emp = employees.find((e) => e.id === empId);
      const w = parseFloat(form.weightage) || 10;

      const { data: newGoal, error } = await supabase.from('goals').insert({
        ...goalPayload,
        employee_id: empId,
        manager_id: emp?.manager_id ?? null,
        weightage: w,
      }).select().maybeSingle();

      if (error) { toast('error', `Failed to push to ${emp?.full_name}`); continue; }
      if (newGoal) {
        await createAuditLog('goals', newGoal.id, 'created', profile.id, `Shared goal pushed to ${emp?.full_name} by ${profile.full_name}`);
        await createNotification(empId, 'Shared Goal Added', `A shared goal "${form.title}" has been pushed to your goal sheet by management.`, 'info');
      }
    }

    toast('success', `Shared goal pushed to ${selectedEmployees.length} employee(s)`);
    setSubmitting(false);
    setShowModal(false);
    setSelectedEmployees([]);
    setForm({ title: '', description: '', thrust_area_id: '', uom: 'numeric_min', target_value: '', target_date: '', weightage: '10' });
    fetchData();
  };

  return (
    <div className="p-6 max-w-[1400px] space-y-6">
      <div className="flex items-center justify-between">
        <div className="bg-blue-500/5 border border-blue-500/20 rounded-xl p-4 flex items-start gap-3 flex-1 mr-4">
          <Zap className="w-5 h-5 text-blue-400 mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-white font-medium text-sm">Shared Goals System</p>
            <p className="text-[#6B7280] text-xs mt-0.5">Push departmental KPIs to multiple employees simultaneously. Recipients can only adjust weightage — goal title and targets are locked.</p>
          </div>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium rounded-lg transition-all shadow-lg shadow-blue-500/20 flex-shrink-0"
        >
          <Share2 className="w-4 h-4" />
          Push Shared Goal
        </button>
      </div>

      {/* Existing shared goals */}
      <div className="bg-[#141417] border border-white/[0.06] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.06]">
          <p className="text-white font-medium text-sm">Pushed Shared Goals</p>
          <p className="text-[#4B5563] text-xs mt-0.5">{sharedGoals.length} goals pushed</p>
        </div>
        {sharedGoals.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Share2 className="w-10 h-10 text-[#374151] mb-3" />
            <p className="text-white font-medium mb-1">No shared goals yet</p>
            <p className="text-[#4B5563] text-sm">Push your first shared KPI to the team.</p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.04]">
            {sharedGoals.map((g) => (
              <div key={g.id} className="px-5 py-3 flex items-center justify-between hover:bg-white/[0.02]">
                <div>
                  <p className="text-white text-sm font-medium">{g.title}</p>
                  <p className="text-[#4B5563] text-xs mt-0.5">Pushed to: {g.employee_name}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] px-2 py-0.5 bg-blue-400/10 text-blue-400 border border-blue-400/20 rounded-full">Shared</span>
                  <span className="text-[#4B5563] text-xs">{new Date(g.created_at).toLocaleDateString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Push shared goal modal */}
      <Modal
        open={showModal}
        onClose={() => setShowModal(false)}
        title="Push Shared Goal"
        subtitle="Define the KPI and select employees to distribute it to"
        size="2xl"
        footer={
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#6B7280]">{selectedEmployees.length} employees selected</span>
            <div className="flex gap-3">
              <button onClick={() => setShowModal(false)} className="px-4 py-2 text-sm text-[#9CA3AF] hover:text-white">Cancel</button>
              <button
                onClick={handlePush}
                disabled={submitting || !form.title || selectedEmployees.length === 0}
                className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-all disabled:opacity-50"
              >
                {submitting ? 'Pushing...' : `Push to ${selectedEmployees.length} Employee${selectedEmployees.length !== 1 ? 's' : ''}`}
              </button>
            </div>
          </div>
        }
      >
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Goal definition */}
          <div className="space-y-4">
            <p className="text-white text-sm font-semibold">Goal Definition</p>
            <div>
              <label className="block text-[#9CA3AF] text-sm mb-1.5">Goal Title *</label>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g., Achieve 95% Customer Satisfaction Score"
                className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-4 py-2.5 text-white placeholder-[#4B5563] text-sm focus:outline-none focus:border-blue-500/50"
              />
            </div>
            <div>
              <label className="block text-[#9CA3AF] text-sm mb-1.5">Description</label>
              <textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                rows={2}
                className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-4 py-2.5 text-white placeholder-[#4B5563] text-sm focus:outline-none focus:border-blue-500/50 resize-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[#9CA3AF] text-sm mb-1.5">Thrust Area</label>
                <select
                  value={form.thrust_area_id}
                  onChange={(e) => setForm({ ...form, thrust_area_id: e.target.value })}
                  className="w-full bg-[#0D0D0F] border border-white/[0.08] rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500/50"
                >
                  <option value="">Select...</option>
                  {thrustAreas.map((ta) => (
                    <option key={ta.id} value={ta.id}>{ta.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[#9CA3AF] text-sm mb-1.5">UoM</label>
                <select
                  value={form.uom}
                  onChange={(e) => setForm({ ...form, uom: e.target.value as UomType })}
                  className="w-full bg-[#0D0D0F] border border-white/[0.08] rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500/50"
                >
                  {(['numeric_min', 'numeric_max', 'timeline', 'zero_based'] as UomType[]).map((u) => (
                    <option key={u} value={u}>{getUomLabel(u).split(' (')[0]}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {form.uom !== 'zero_based' && form.uom !== 'timeline' && (
                <div>
                  <label className="block text-[#9CA3AF] text-sm mb-1.5">Target Value</label>
                  <input type="number" value={form.target_value} onChange={(e) => setForm({ ...form, target_value: e.target.value })}
                    className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500/50" />
                </div>
              )}
              {form.uom === 'timeline' && (
                <div>
                  <label className="block text-[#9CA3AF] text-sm mb-1.5">Target Date</label>
                  <input type="date" value={form.target_date} onChange={(e) => setForm({ ...form, target_date: e.target.value })}
                    className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500/50" />
                </div>
              )}
              <div>
                <label className="block text-[#9CA3AF] text-sm mb-1.5">Default Weightage %</label>
                <input type="number" min="10" max="100" value={form.weightage} onChange={(e) => setForm({ ...form, weightage: e.target.value })}
                  className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500/50" />
              </div>
            </div>
          </div>

          {/* Employee selector */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <p className="text-white text-sm font-semibold">Select Recipients</p>
              <button
                onClick={() => setSelectedEmployees(selectedEmployees.length === employees.length ? [] : employees.map((e) => e.id))}
                className="text-blue-400 text-xs hover:text-blue-300"
              >
                {selectedEmployees.length === employees.length ? 'Deselect all' : 'Select all'}
              </button>
            </div>
            <div className="space-y-1.5 max-h-80 overflow-y-auto">
              {employees.map((emp) => {
                const selected = selectedEmployees.includes(emp.id);
                return (
                  <button
                    key={emp.id}
                    onClick={() => toggleEmployee(emp.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all border text-left ${
                      selected ? 'bg-blue-500/10 border-blue-500/30' : 'bg-white/[0.02] border-white/[0.06] hover:border-white/[0.12]'
                    }`}
                  >
                    <div className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 transition-all ${selected ? 'bg-blue-500 border-blue-500' : 'border-white/[0.2]'}`}>
                      {selected && <span className="text-white text-[10px] font-bold">✓</span>}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm font-medium ${selected ? 'text-white' : 'text-[#9CA3AF]'}`}>{emp.full_name}</p>
                      <p className="text-[#4B5563] text-xs">{emp.designation ?? ''} · {(emp.department as { name?: string } | undefined)?.name ?? ''}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
