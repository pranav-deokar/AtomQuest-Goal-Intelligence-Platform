import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import type { Goal, GoalCheckin } from '../../lib/database.types';
import { computeProgress, getProgressStatusLabel, getProgressStatusColor } from '../../lib/utils';
import ProgressBar from '../../components/ui/ProgressBar';
import { Target } from 'lucide-react';

export default function ProgressPage() {
  const { profile } = useAuth();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [allCheckins, setAllCheckins] = useState<GoalCheckin[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    Promise.all([
      supabase.from('goals').select('*, thrust_area:thrust_areas(*)').eq('employee_id', profile.id).eq('status', 'approved'),
      supabase.from('goal_checkins').select('*').eq('employee_id', profile.id).order('created_at', { ascending: true }),
    ]).then(([{ data: g }, { data: c }]) => {
      setGoals(g ?? []);
      setAllCheckins(c ?? []);
      setLoading(false);
    });
  }, [profile]);

  const totalWeight = goals.reduce((s, g) => s + g.weightage, 0);
  const overallProgress = goals.length > 0
    ? goals.reduce((sum, goal) => {
        const checkins = allCheckins.filter((c) => c.goal_id === goal.id);
        const latest = checkins[checkins.length - 1];
        const p = latest ? computeProgress(goal.uom, goal.target_value, latest.actual_value, goal.target_date, latest.completion_date) : 0;
        return sum + (p * goal.weightage / 100);
      }, 0)
    : 0;

  const periods = ['q1', 'q2', 'q3', 'q4_annual'] as const;

  return (
    <div className="p-6 max-w-[1400px] space-y-6">
      {/* Overview */}
      <div className="bg-[#141417] border border-white/[0.06] rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-white font-semibold">Overall Weighted Progress</p>
            <p className="text-[#4B5563] text-xs mt-0.5">Across {goals.length} approved goals</p>
          </div>
          <div className="text-right">
            <p className="text-white font-bold text-3xl">{overallProgress.toFixed(1)}%</p>
            <p className="text-[#4B5563] text-xs">{totalWeight}% total weight</p>
          </div>
        </div>
        <ProgressBar value={overallProgress} size="lg" />
      </div>

      {/* Per-goal breakdown */}
      {loading ? (
        <div className="text-[#4B5563] text-sm">Loading...</div>
      ) : goals.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-[#141417] border border-white/[0.06] rounded-xl text-center">
          <Target className="w-10 h-10 text-[#374151] mb-3" />
          <p className="text-white font-medium">No approved goals yet</p>
        </div>
      ) : (
        <div className="space-y-4">
          {goals.map((goal) => {
            const goalCheckins = allCheckins.filter((c) => c.goal_id === goal.id);
            const latest = goalCheckins[goalCheckins.length - 1];
            const currentProgress = latest
              ? computeProgress(goal.uom, goal.target_value, latest.actual_value, goal.target_date, latest.completion_date)
              : 0;
            const thrustColor = (goal.thrust_area as { color?: string } | undefined)?.color ?? '#4B5563';

            return (
              <div key={goal.id} className="bg-[#141417] border border-white/[0.06] rounded-xl overflow-hidden">
                <div className="p-5">
                  <div className="flex items-start justify-between gap-4 mb-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: thrustColor }} />
                        <span className="text-[#6B7280] text-xs">{goal.thrust_area?.name ?? ''}</span>
                        <span className="text-[#374151]">·</span>
                        <span className="text-[#6B7280] text-xs">{goal.weightage}% weight</span>
                      </div>
                      <p className="text-white font-semibold text-sm">{goal.title}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-white font-bold text-xl">{currentProgress.toFixed(0)}%</p>
                      {latest && (
                        <span className={`text-xs px-2 py-0.5 rounded-full border ${getProgressStatusColor(latest.progress_status)}`}>
                          {getProgressStatusLabel(latest.progress_status)}
                        </span>
                      )}
                    </div>
                  </div>
                  <ProgressBar value={currentProgress} size="md" />

                  {/* Quarter breakdown */}
                  <div className="mt-4 grid grid-cols-4 gap-2">
                    {periods.map((period) => {
                      const checkin = goalCheckins.find((c) => c.period === period);
                      const p = checkin ? computeProgress(goal.uom, goal.target_value, checkin.actual_value, goal.target_date, checkin.completion_date) : null;
                      return (
                        <div key={period} className={`rounded-lg p-3 text-center border ${checkin ? 'bg-white/[0.03] border-white/[0.06]' : 'bg-transparent border-dashed border-white/[0.04]'}`}>
                          <p className="text-[#4B5563] text-[10px] uppercase tracking-wide mb-1">
                            {period === 'q4_annual' ? 'Annual' : period.toUpperCase()}
                          </p>
                          {p !== null ? (
                            <>
                              <p className="text-white font-bold text-base">{p.toFixed(0)}%</p>
                              <p className="text-[#4B5563] text-[10px]">
                                {checkin?.actual_value ?? '—'} / {goal.target_value ?? '—'}
                              </p>
                            </>
                          ) : (
                            <p className="text-[#374151] text-xs">—</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
