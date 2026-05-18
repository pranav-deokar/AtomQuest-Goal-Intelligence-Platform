import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import type { Goal, Department } from '../../lib/database.types';
import { computeProgress } from '../../lib/utils';
import ProgressBar from '../../components/ui/ProgressBar';
import { TrendingUp, Target, Users, Activity } from 'lucide-react';

interface DeptStat {
  dept: Department;
  goalCount: number;
  approvedCount: number;
  avgProgress: number;
  employees: number;
}

export default function AnalyticsPage() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [deptStats, setDeptStats] = useState<DeptStat[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      supabase.from('goals').select('*, employee:profiles!goals_employee_id_fkey(department_id), checkins:goal_checkins(*), thrust_area:thrust_areas(name, color)'),
      supabase.from('departments').select('*'),
      supabase.from('profiles').select('id, department_id, role').eq('role', 'employee'),
    ]).then(([{ data: goalsData }, { data: depsData }, { data: empsData }]) => {
      const g = goalsData ?? [];
      const deps = depsData ?? [];
      const emps = empsData ?? [];

      setGoals(g);

      const stats: DeptStat[] = deps.map((dept) => {
        const deptEmps = emps.filter((e) => e.department_id === dept.id);
        const deptGoals = g.filter((goal) => {
          const emp = goal.employee as { department_id?: string } | undefined;
          return emp?.department_id === dept.id;
        });
        const approved = deptGoals.filter((goal) => goal.status === 'approved');
        const avgP = approved.length > 0
          ? approved.reduce((sum, goal) => {
              const c = (goal.checkins as { actual_value: number | null; completion_date: string | null }[] | undefined)?.[0];
              return sum + computeProgress(goal.uom, goal.target_value, c?.actual_value ?? null, goal.target_date, c?.completion_date ?? null);
            }, 0) / approved.length
          : 0;
        return { dept, goalCount: deptGoals.length, approvedCount: approved.length, avgProgress: avgP, employees: deptEmps.length };
      }).filter((s) => s.goalCount > 0 || s.employees > 0);

      setDeptStats(stats);
      setLoading(false);
    });
  }, []);

  // UoM distribution
  const uomDist = goals.reduce<Record<string, number>>((acc, g) => {
    acc[g.uom] = (acc[g.uom] ?? 0) + 1;
    return acc;
  }, {});

  // Status distribution
  const statusDist = goals.reduce<Record<string, number>>((acc, g) => {
    acc[g.status] = (acc[g.status] ?? 0) + 1;
    return acc;
  }, {});

  // Thrust area distribution
  const thrustDist = goals.reduce<Record<string, { name: string; count: number; color: string }>>((acc, g) => {
    if (g.thrust_area) {
      const ta = g.thrust_area as { name: string; color: string };
      if (!acc[ta.name]) acc[ta.name] = { name: ta.name, count: 0, color: ta.color };
      acc[ta.name].count++;
    }
    return acc;
  }, {});

  const thrustList = Object.values(thrustDist).sort((a, b) => b.count - a.count);
  const totalGoals = goals.length;

  const uomLabels: Record<string, string> = {
    numeric_min: 'Higher is Better',
    numeric_max: 'Lower is Better',
    timeline: 'Timeline',
    zero_based: 'Zero-based',
  };
  const statusColors: Record<string, string> = {
    approved: '#10B981', submitted: '#3B82F6', draft: '#6B7280', rejected: '#EF4444', rework: '#F59E0B', under_review: '#F59E0B',
  };

  return (
    <div className="p-6 max-w-[1400px] space-y-6">
      {/* Top stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Goals', value: goals.length, icon: Target, color: 'text-blue-400', bg: 'bg-blue-400/10' },
          { label: 'Approved Goals', value: goals.filter((g) => g.status === 'approved').length, icon: TrendingUp, color: 'text-emerald-400', bg: 'bg-emerald-400/10' },
          { label: 'Departments Active', value: deptStats.filter((d) => d.goalCount > 0).length, icon: Users, color: 'text-blue-400', bg: 'bg-blue-400/10' },
          {
            label: 'Avg Org Progress',
            value: goals.filter((g) => g.status === 'approved').length > 0
              ? `${(goals.filter((g) => g.status === 'approved').reduce((sum, goal) => {
                  const c = (goal.checkins as { actual_value: number | null; completion_date: string | null }[] | undefined)?.[0];
                  return sum + computeProgress(goal.uom, goal.target_value, c?.actual_value ?? null, goal.target_date, c?.completion_date ?? null);
                }, 0) / goals.filter((g) => g.status === 'approved').length).toFixed(1)}%`
              : '0%',
            icon: Activity, color: 'text-emerald-400', bg: 'bg-emerald-400/10'
          },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="bg-[#141417] border border-white/[0.06] rounded-xl p-4">
              <div className="flex items-center gap-3 mb-3">
                <div className={`w-9 h-9 rounded-lg ${stat.bg} flex items-center justify-center`}>
                  <Icon style={{ width: '18px', height: '18px' }} className={stat.color} />
                </div>
                <p className="text-[#6B7280] text-xs">{stat.label}</p>
              </div>
              <p className="text-white text-2xl font-bold">{loading ? '—' : stat.value}</p>
            </div>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Department performance */}
        <div className="bg-[#141417] border border-white/[0.06] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-white/[0.06]">
            <p className="text-white font-medium text-sm">Department Performance</p>
            <p className="text-[#4B5563] text-xs mt-0.5">Average progress by department</p>
          </div>
          <div className="p-5 space-y-4">
            {loading ? (
              <div className="text-[#4B5563] text-sm">Loading...</div>
            ) : deptStats.length === 0 ? (
              <div className="text-[#4B5563] text-sm text-center py-4">No department data</div>
            ) : (
              deptStats.map((s) => (
                <div key={s.dept.id}>
                  <div className="flex items-center justify-between mb-1.5">
                    <div>
                      <span className="text-white text-sm">{s.dept.name}</span>
                      <span className="text-[#4B5563] text-xs ml-2">{s.goalCount} goals · {s.employees} employees</span>
                    </div>
                    <span className="text-white text-sm font-medium">{s.avgProgress.toFixed(0)}%</span>
                  </div>
                  <ProgressBar value={s.avgProgress} size="sm" />
                </div>
              ))
            )}
          </div>
        </div>

        {/* Thrust area distribution */}
        <div className="bg-[#141417] border border-white/[0.06] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-white/[0.06]">
            <p className="text-white font-medium text-sm">Goal Distribution by Thrust Area</p>
            <p className="text-[#4B5563] text-xs mt-0.5">{totalGoals} total goals</p>
          </div>
          <div className="p-5 space-y-3">
            {loading ? (
              <div className="text-[#4B5563] text-sm">Loading...</div>
            ) : thrustList.length === 0 ? (
              <div className="text-[#4B5563] text-sm text-center py-4">No thrust area data</div>
            ) : (
              thrustList.map((t) => {
                const pct = totalGoals > 0 ? (t.count / totalGoals) * 100 : 0;
                return (
                  <div key={t.name}>
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: t.color }} />
                        <span className="text-white text-xs">{t.name}</span>
                      </div>
                      <span className="text-[#9CA3AF] text-xs">{t.count} ({pct.toFixed(0)}%)</span>
                    </div>
                    <div className="h-1 bg-white/[0.06] rounded-full overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: t.color }} />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Status distribution */}
        <div className="bg-[#141417] border border-white/[0.06] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-white/[0.06]">
            <p className="text-white font-medium text-sm">Goal Status Distribution</p>
          </div>
          <div className="p-5">
            <div className="grid grid-cols-3 gap-3">
              {Object.entries(statusDist).map(([status, count]) => (
                <div key={status} className="bg-white/[0.03] rounded-lg p-3 border border-white/[0.04] text-center">
                  <p className="text-white text-xl font-bold">{count}</p>
                  <p className="text-xs mt-0.5" style={{ color: statusColors[status] ?? '#6B7280' }}>
                    {status.charAt(0).toUpperCase() + status.slice(1).replace('_', ' ')}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* UoM distribution */}
        <div className="bg-[#141417] border border-white/[0.06] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-white/[0.06]">
            <p className="text-white font-medium text-sm">UoM Type Distribution</p>
            <p className="text-[#4B5563] text-xs mt-0.5">How employees measure their goals</p>
          </div>
          <div className="p-5 space-y-3">
            {Object.entries(uomDist).map(([uom, count]) => {
              const pct = totalGoals > 0 ? (count / totalGoals) * 100 : 0;
              return (
                <div key={uom}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-white">{uomLabels[uom] ?? uom}</span>
                    <span className="text-[#6B7280]">{count} ({pct.toFixed(0)}%)</span>
                  </div>
                  <ProgressBar value={pct} size="sm" color="blue" />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* AI Insight card */}
      <div className="bg-gradient-to-r from-blue-500/10 via-blue-500/5 to-transparent border border-blue-500/20 rounded-xl p-5">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-500/30 flex items-center justify-center flex-shrink-0">
            <Activity className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <p className="text-white font-semibold text-sm mb-1">Organizational Health Intelligence</p>
            <div className="space-y-1 text-sm text-[#9CA3AF]">
              {goals.filter((g) => g.status === 'approved').length > 0 && (
                <p>· {goals.filter((g) => g.status === 'approved').length} goals approved — organization is actively tracking performance.</p>
              )}
              {goals.filter((g) => ['submitted', 'under_review'].includes(g.status)).length > 0 && (
                <p>· <span className="text-amber-400">{goals.filter((g) => ['submitted', 'under_review'].includes(g.status)).length} goals awaiting approval</span> — managers should prioritize reviews.</p>
              )}
              {deptStats.length > 0 && (
                <p>· Top performing department: <span className="text-emerald-400">{[...deptStats].sort((a, b) => b.avgProgress - a.avgProgress)[0]?.dept.name}</span></p>
              )}
              {deptStats.filter((d) => d.avgProgress < 30 && d.goalCount > 0).length > 0 && (
                <p>· <span className="text-red-400">{deptStats.filter((d) => d.avgProgress < 30 && d.goalCount > 0).length} departments</span> have below 30% progress — consider intervention.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
