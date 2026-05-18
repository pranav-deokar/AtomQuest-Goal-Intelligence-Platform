import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import type { GoalCycle, ThrustArea } from '../../lib/database.types';
import { useToast } from '../../components/ui/Toast';
import { formatDate } from '../../lib/utils';
import { Settings, Calendar, Target, Save, CheckCircle } from 'lucide-react';

export default function SettingsPage() {
  const toast = useToast();
  const [cycle, setCycle] = useState<GoalCycle | null>(null);
  const [thrustAreas, setThrustAreas] = useState<ThrustArea[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase.from('goal_cycles').select('*').eq('is_active', true).maybeSingle().then(({ data }) => setCycle(data));
    supabase.from('thrust_areas').select('*').order('name').then(({ data }) => setThrustAreas(data ?? []));
  }, []);

  const saveCycle = async () => {
    if (!cycle) return;
    setSaving(true);
    const { error } = await supabase.from('goal_cycles').update(cycle).eq('id', cycle.id);
    if (error) { toast('error', 'Failed to save cycle'); } else { toast('success', 'Goal cycle updated'); }
    setSaving(false);
  };

  const toggleThrustArea = async (ta: ThrustArea) => {
    await supabase.from('thrust_areas').update({ is_active: !ta.is_active }).eq('id', ta.id);
    setThrustAreas((prev) => prev.map((t) => t.id === ta.id ? { ...t, is_active: !ta.is_active } : t));
  };

  return (
    <div className="p-6 max-w-[1400px] space-y-6">
      {/* Cycle configuration */}
      {cycle && (
        <div className="bg-[#141417] border border-white/[0.06] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-white/[0.06] flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Calendar className="w-4 h-4 text-blue-400" />
              <div>
                <p className="text-white font-medium text-sm">Goal Cycle Configuration</p>
                <p className="text-[#4B5563] text-xs mt-0.5">Active cycle: {cycle.name}</p>
              </div>
            </div>
            <button
              onClick={saveCycle}
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm rounded-lg transition-all disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
          <div className="p-5">
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { label: 'Phase 1 Start (Goal Setting)', field: 'phase1_start' as keyof GoalCycle, type: 'date' },
                { label: 'Phase 1 End', field: 'phase1_end' as keyof GoalCycle, type: 'date' },
                { label: 'Q1 Check-in Start', field: 'q1_start' as keyof GoalCycle, type: 'date' },
                { label: 'Q1 Check-in End', field: 'q1_end' as keyof GoalCycle, type: 'date' },
                { label: 'Q2 Check-in Start', field: 'q2_start' as keyof GoalCycle, type: 'date' },
                { label: 'Q2 Check-in End', field: 'q2_end' as keyof GoalCycle, type: 'date' },
                { label: 'Q3 Check-in Start', field: 'q3_start' as keyof GoalCycle, type: 'date' },
                { label: 'Q3 Check-in End', field: 'q3_end' as keyof GoalCycle, type: 'date' },
                { label: 'Q4/Annual Start', field: 'q4_start' as keyof GoalCycle, type: 'date' },
                { label: 'Q4/Annual End', field: 'q4_end' as keyof GoalCycle, type: 'date' },
              ].map(({ label, field }) => (
                <div key={field}>
                  <label className="block text-[#9CA3AF] text-xs mb-1.5">{label}</label>
                  <input
                    type="date"
                    value={cycle[field] as string ?? ''}
                    onChange={(e) => setCycle({ ...cycle, [field]: e.target.value })}
                    className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500/50"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Thrust areas */}
      <div className="bg-[#141417] border border-white/[0.06] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.06] flex items-center gap-3">
          <Target className="w-4 h-4 text-blue-400" />
          <div>
            <p className="text-white font-medium text-sm">Thrust Areas</p>
            <p className="text-[#4B5563] text-xs mt-0.5">Manage goal thrust area categories</p>
          </div>
        </div>
        <div className="divide-y divide-white/[0.04]">
          {thrustAreas.map((ta) => (
            <div key={ta.id} className="px-5 py-3 flex items-center justify-between hover:bg-white/[0.02]">
              <div className="flex items-center gap-3">
                <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: ta.color }} />
                <div>
                  <p className="text-white text-sm">{ta.name}</p>
                  <p className="text-[#4B5563] text-xs">{ta.description}</p>
                </div>
              </div>
              <button
                onClick={() => toggleThrustArea(ta)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${
                  ta.is_active
                    ? 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20 hover:bg-emerald-400/20'
                    : 'text-gray-400 bg-gray-400/10 border-gray-400/20 hover:bg-gray-400/20'
                }`}
              >
                <CheckCircle className="w-3 h-3" />
                {ta.is_active ? 'Active' : 'Inactive'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* System info */}
      <div className="bg-[#141417] border border-white/[0.06] rounded-xl p-5">
        <div className="flex items-center gap-3 mb-4">
          <Settings className="w-4 h-4 text-blue-400" />
          <p className="text-white font-medium text-sm">System Information</p>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          {[
            { label: 'Platform', value: 'AtomQuest Goals v1.0' },
            { label: 'Active Cycle', value: cycle?.name ?? '—' },
            { label: 'Cycle Year', value: cycle?.year.toString() ?? '—' },
            { label: 'Phase 1 Opens', value: cycle ? formatDate(cycle.phase1_start) : '—' },
          ].map((item) => (
            <div key={item.label} className="bg-white/[0.03] rounded-lg p-3 border border-white/[0.04]">
              <p className="text-[#4B5563] text-xs mb-1">{item.label}</p>
              <p className="text-white text-sm font-medium">{item.value}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
