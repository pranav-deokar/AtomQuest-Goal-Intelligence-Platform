import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { computeProgress, timeAgo } from '../../lib/utils';
import { Activity, TrendingUp, AlertTriangle, Users, Target, BarChart3, Radio, Maximize2, Minimize2 } from 'lucide-react';

interface DeptMetric {
  name: string;
  code: string;
  goalCount: number;
  approvedCount: number;
  avgProgress: number;
  employeeCount: number;
  riskLevel: number;
}

export default function CommandCenter() {
  const [deptMetrics, setDeptMetrics] = useState<DeptMetric[]>([]);
  const [totalGoals, setTotalGoals] = useState(0);
  const [approvedGoals, setApprovedGoals] = useState(0);
  const [pendingGoals, setPendingGoals] = useState(0);
  const [avgProgress, setAvgProgress] = useState(0);
  const [totalEmployees, setTotalEmployees] = useState(0);
  const [recentActivity, setRecentActivity] = useState<{ description: string; actor_name: string; created_at: string; action: string }[]>([]);
  const [, setLoading] = useState(true);
  const [executiveMode, setExecutiveMode] = useState(false);
  const [execSlide, setExecSlide] = useState(0);

  useEffect(() => {
    async function load() {
      const [{ data: goalsData }, { data: deptsData }, { data: empsData }, { data: auditData }] = await Promise.all([
        supabase.from('goals').select('*, employee:profiles!goals_employee_id_fkey(id, full_name, department_id), checkins:goal_checkins(*)'),
        supabase.from('departments').select('*'),
        supabase.from('profiles').select('id, department_id, role').eq('is_active', true),
        supabase.from('audit_logs').select('*, actor:profiles!audit_logs_actor_id_fkey(full_name)').order('created_at', { ascending: false }).limit(12),
      ]);

      const goals = goalsData ?? [];
      const depts = deptsData ?? [];
      const emps = empsData ?? [];
      const audits = auditData ?? [];

      const approved = goals.filter((g) => g.status === 'approved');
      const pending = goals.filter((g) => ['submitted', 'under_review'].includes(g.status));
      const avgP = approved.length > 0
        ? approved.reduce((sum, g) => {
            const c = (g.checkins as { actual_value: number | null; completion_date: string | null }[] | undefined)?.[0];
            return sum + computeProgress(g.uom, g.target_value, c?.actual_value ?? null, g.target_date, c?.completion_date ?? null);
          }, 0) / approved.length
        : 0;

      setTotalGoals(goals.length);
      setApprovedGoals(approved.length);
      setPendingGoals(pending.length);
      setAvgProgress(avgP);
      setTotalEmployees(emps.length);

      setRecentActivity(audits.map((a) => ({
        description: a.description,
        actor_name: (a.actor as { full_name?: string } | null)?.full_name ?? 'System',
        created_at: a.created_at,
        action: a.action,
      })));

      const deptStats: DeptMetric[] = depts.map((dept) => {
        const deptEmps = emps.filter((e) => e.department_id === dept.id);
        const deptGoals = goals.filter((g) => {
          const emp = g.employee as { department_id?: string } | undefined;
          return emp?.department_id === dept.id;
        });
        const deptApproved = deptGoals.filter((g) => g.status === 'approved');
        const deptAvg = deptApproved.length > 0
          ? deptApproved.reduce((sum, g) => {
              const c = (g.checkins as { actual_value: number | null; completion_date: string | null }[] | undefined)?.[0];
              return sum + computeProgress(g.uom, g.target_value, c?.actual_value ?? null, g.target_date, c?.completion_date ?? null);
            }, 0) / deptApproved.length
          : 0;
        const risk = deptAvg < 30 ? 80 : deptAvg < 50 ? 50 : deptAvg < 70 ? 20 : 5;

        return {
          name: dept.name, code: dept.code,
          goalCount: deptGoals.length, approvedCount: deptApproved.length,
          avgProgress: Math.round(deptAvg), employeeCount: deptEmps.length,
          riskLevel: risk,
        };
      });

      setDeptMetrics(deptStats);
      setLoading(false);
    }
    load();
  }, []);

  // Executive mode auto-advance
  useEffect(() => {
    if (!executiveMode) return;
    const timer = setInterval(() => {
      setExecSlide((prev) => (prev + 1) % 4);
    }, 6000);
    return () => clearInterval(timer);
  }, [executiveMode]);

  const maxGoals = Math.max(...deptMetrics.map((d) => d.goalCount), 1);
  const actionColors: Record<string, string> = {
    approved: 'text-emerald-400', rejected: 'text-red-400', submitted: 'text-blue-400',
    created: 'text-blue-400', updated: 'text-amber-400', unlocked: 'text-orange-400',
    locked: 'text-amber-400', returned: 'text-amber-400',
  };

  const execSlides = [
    { title: 'Organizational Pulse', sub: 'Real-time goal completion and workforce alignment' },
    { title: 'Department Performance', sub: 'Comparative analysis across business units' },
    { title: 'Risk Landscape', sub: 'Identifying bottlenecks and intervention points' },
    { title: 'Activity Intelligence', sub: 'Live workflow and decision velocity' },
  ];

  return (
    <div className={`min-h-full ${executiveMode ? 'fixed inset-0 z-[90] bg-[#060607]' : ''} atmosphere-command`}>
      {/* Executive mode toggle */}
      {!executiveMode && (
        <div className="p-6 pb-0 flex items-center justify-between max-w-[1400px]">
          <div className="flex items-center gap-4">
            <div className="relative">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500/20 to-emerald-500/10 border border-blue-500/20 flex items-center justify-center depth-glow-blue">
                <Radio className="w-6 h-6 text-blue-400" />
                <div className="absolute inset-0 rounded-2xl border border-blue-400/30 animate-pulse-ring" />
              </div>
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Command Center</h2>
              <p className="text-[#4B5563] text-sm">Organization-wide operational intelligence</p>
            </div>
          </div>
          <button
            onClick={() => setExecutiveMode(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-[#9CA3AF] hover:text-white hover:border-white/[0.16] transition-all magnetic"
          >
            <Maximize2 className="w-4 h-4" />
            Executive Mode
          </button>
        </div>
      )}

      {/* Executive mode header */}
      {executiveMode && (
        <div className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between px-8 py-4 bg-gradient-to-b from-[#060607] to-transparent">
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-blue-400 animate-glow-pulse" />
            <span className="text-blue-400 text-xs font-medium uppercase tracking-widest">Executive Briefing</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              {execSlides.map((_, i) => (
                <button key={i} onClick={() => setExecSlide(i)}
                  className={`w-8 h-1 rounded-full transition-all ${execSlide === i ? 'bg-blue-400' : 'bg-white/10'}`} />
              ))}
            </div>
            <button onClick={() => setExecutiveMode(false)}
              className="p-2 rounded-lg text-[#6B7280] hover:text-white hover:bg-white/[0.06] transition-all">
              <Minimize2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <div className={`${executiveMode ? 'p-8 pt-16' : 'p-6 pt-4'} max-w-[1400px]`}>
        {/* Executive slide title */}
        {executiveMode && (
          <div className="mb-8 animate-fadeIn" key={execSlide}>
            <h1 className="text-3xl font-bold text-white mb-1">{execSlides[execSlide].title}</h1>
            <p className="text-[#6B7280] text-sm">{execSlides[execSlide].sub}</p>
          </div>
        )}

        {/* Top metrics - always visible */}
        {(!executiveMode || execSlide === 0) && (
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-6 stagger-children">
            {[
              { label: 'Total Goals', value: totalGoals, icon: Target, color: 'text-blue-400', bg: 'bg-blue-400/10' },
              { label: 'Approved', value: approvedGoals, icon: TrendingUp, color: 'text-emerald-400', bg: 'bg-emerald-400/10' },
              { label: 'Pending Review', value: pendingGoals, icon: AlertTriangle, color: 'text-amber-400', bg: 'bg-amber-400/10' },
              { label: 'Avg Progress', value: `${avgProgress.toFixed(0)}%`, icon: BarChart3, color: avgProgress > 60 ? 'text-emerald-400' : 'text-amber-400', bg: 'bg-blue-400/10' },
              { label: 'Active Workforce', value: totalEmployees, icon: Users, color: 'text-blue-400', bg: 'bg-blue-400/10' },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div key={stat.label} className="bg-[#0D0D0F] border border-white/[0.06] rounded-2xl p-4 depth-1 relative overflow-hidden group hover:border-white/[0.12] transition-all">
                  <div className="absolute top-0 right-0 w-16 h-16 opacity-[0.03] -mr-2 -mt-2">
                    <Icon style={{ width: '64px', height: '64px' }} className={stat.color} />
                  </div>
                  <div className="flex items-center gap-2 mb-2">
                    <div className={`w-7 h-7 rounded-lg ${stat.bg} flex items-center justify-center`}>
                      <Icon style={{ width: '14px', height: '14px' }} className={stat.color} />
                    </div>
                    <p className="text-[#4B5563] text-[10px] uppercase tracking-wider font-medium">{stat.label}</p>
                  </div>
                  <p className={`text-2xl font-bold ${stat.color} counter-animate`}>{stat.value}</p>
                </div>
              );
            })}
          </div>
        )}

        <div className={`grid ${executiveMode ? 'lg:grid-cols-3' : 'lg:grid-cols-3'} gap-5`}>
          {/* Department heatmap */}
          {(!executiveMode || execSlide === 1) && (
            <div className={`${executiveMode ? 'lg:col-span-2' : 'lg:col-span-2'} bg-[#0D0D0F] border border-white/[0.06] rounded-2xl p-6 depth-2 relative overflow-hidden`}>
              <div className="absolute inset-0 opacity-[0.015]" style={{
                backgroundImage: 'radial-gradient(circle at 50% 50%, rgba(59,130,246,0.2) 0%, transparent 70%)',
              }} />
              <div className="flex items-center justify-between mb-5">
                <div>
                  <p className="text-white font-semibold text-sm">Department Performance Matrix</p>
                  <p className="text-[#4B5563] text-xs mt-0.5">Goal completion and risk by business unit</p>
                </div>
                <div className="flex items-center gap-2 text-[10px]">
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400" /> Low Risk</span>
                  <span className="flex items-center gap-1 text-amber-400"><span className="w-2 h-2 rounded-full bg-amber-400" /> Medium</span>
                  <span className="flex items-center gap-1 text-red-400"><span className="w-2 h-2 rounded-full bg-red-400" /> High</span>
                </div>
              </div>

              <div className="space-y-3">
                {deptMetrics.sort((a, b) => b.avgProgress - a.avgProgress).map((dept, i) => (
                  <div key={dept.code} className="flex items-center gap-4 group" style={{ animationDelay: `${i * 60}ms` }}>
                    <div className="w-28 flex-shrink-0">
                      <p className="text-white text-xs font-medium truncate">{dept.name}</p>
                      <p className="text-[#4B5563] text-[10px]">{dept.employeeCount} members</p>
                    </div>

                    {/* Progress bar with heatmap color */}
                    <div className="flex-1 relative">
                      <div className="h-8 bg-white/[0.02] rounded-lg overflow-hidden border border-white/[0.04] relative">
                        <div
                          className="h-full rounded-lg transition-all duration-700 relative"
                          style={{
                            width: `${Math.max(dept.avgProgress, 2)}%`,
                            background: `linear-gradient(90deg, ${
                              dept.riskLevel > 50 ? 'rgba(239,68,68,0.15)' : dept.riskLevel > 25 ? 'rgba(245,158,11,0.12)' : 'rgba(16,185,129,0.12)'
                            }, ${
                              dept.riskLevel > 50 ? 'rgba(239,68,68,0.25)' : dept.riskLevel > 25 ? 'rgba(245,158,11,0.2)' : 'rgba(16,185,129,0.2)'
                            })`,
                          }}
                        >
                          <div className="absolute inset-0 animate-shimmer" />
                        </div>
                        <div className="absolute inset-0 flex items-center justify-end pr-3">
                          <span className="text-white text-xs font-bold">{dept.avgProgress}%</span>
                        </div>
                      </div>
                    </div>

                    {/* Goal count indicator */}
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <div className="flex gap-0.5">
                        {Array.from({ length: Math.min(8, Math.ceil(dept.goalCount / maxGoals * 8)) }).map((_, j) => (
                          <div key={j} className={`w-1.5 h-4 rounded-sm ${
                            dept.riskLevel > 50 ? 'bg-red-400/30' : dept.riskLevel > 25 ? 'bg-amber-400/30' : 'bg-emerald-400/30'
                          }`} />
                        ))}
                      </div>
                      <span className="text-[#4B5563] text-[10px]">{dept.goalCount}</span>
                    </div>

                    {/* Risk indicator */}
                    <div className={`w-2 h-2 rounded-full flex-shrink-0 ${
                      dept.riskLevel > 50 ? 'bg-red-400 animate-glow-pulse' : dept.riskLevel > 25 ? 'bg-amber-400' : 'bg-emerald-400'
                    }`} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Live activity stream */}
          {(!executiveMode || execSlide === 3) && (
            <div className="bg-[#0D0D0F] border border-white/[0.06] rounded-2xl p-6 depth-2 relative overflow-hidden">
              <div className="flex items-center gap-2 mb-5">
                <div className="w-2 h-2 rounded-full bg-emerald-400 animate-glow-pulse" />
                <p className="text-white font-semibold text-sm">Live Activity</p>
              </div>

              <div className="space-y-0 divide-y divide-white/[0.04]">
                {recentActivity.length === 0 ? (
                  <div className="py-8 text-center">
                    <Activity className="w-8 h-8 text-[#374151] mx-auto mb-2" />
                    <p className="text-[#4B5563] text-xs">No recent activity</p>
                  </div>
                ) : (
                  recentActivity.map((event, i) => (
                    <div key={i} className="py-3 flex items-start gap-3 animate-fadeIn" style={{ animationDelay: `${i * 40}ms` }}>
                      <div className="w-1 h-1 rounded-full mt-1.5 flex-shrink-0 bg-blue-400" />
                      <div className="flex-1 min-w-0">
                        <p className="text-[#9CA3AF] text-xs leading-relaxed">{event.description}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[#4B5563] text-[10px]">{event.actor_name}</span>
                          <span className={`text-[10px] capitalize ${actionColors[event.action] ?? 'text-gray-400'}`}>{event.action.replace('_', ' ')}</span>
                          <span className="text-[#374151] text-[10px]">{timeAgo(event.created_at)}</span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Strategic KPI landscape - visible in exec mode slide 2 */}
        {(executiveMode && execSlide === 2) && (
          <div className="mt-6 animate-fadeIn">
            <div className="bg-[#0D0D0F] border border-white/[0.06] rounded-2xl p-8 depth-3 relative overflow-hidden">
              <div className="absolute inset-0 opacity-[0.02]" style={{
                backgroundImage: 'radial-gradient(circle at 30% 50%, rgba(239,68,68,0.2) 0%, transparent 50%), radial-gradient(circle at 70% 50%, rgba(16,185,129,0.2) 0%, transparent 50%)',
              }} />
              <p className="text-white font-semibold text-lg mb-2">Risk Landscape</p>
              <p className="text-[#6B7280] text-sm mb-8">Department risk clusters and intervention priorities</p>

              <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                {deptMetrics.sort((a, b) => b.riskLevel - a.riskLevel).map((dept) => (
                  <div key={dept.code} className={`rounded-2xl p-5 border transition-all ${
                    dept.riskLevel > 50 ? 'bg-red-500/5 border-red-500/20 depth-glow-red' :
                    dept.riskLevel > 25 ? 'bg-amber-500/5 border-amber-500/20 depth-glow-amber' :
                    'bg-emerald-500/5 border-emerald-500/20 depth-glow-emerald'
                  }`}>
                    <div className="flex items-center justify-between mb-3">
                      <p className="text-white font-medium text-sm">{dept.name}</p>
                      <span className={`text-xs px-2 py-0.5 rounded-full border ${
                        dept.riskLevel > 50 ? 'text-red-400 bg-red-400/10 border-red-400/20' :
                        dept.riskLevel > 25 ? 'text-amber-400 bg-amber-400/10 border-amber-400/20' :
                        'text-emerald-400 bg-emerald-400/10 border-emerald-400/20'
                      }`}>
                        {dept.riskLevel > 50 ? 'High Risk' : dept.riskLevel > 25 ? 'Monitor' : 'Healthy'}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <p className="text-[#4B5563] text-[10px]">Goals</p>
                        <p className="text-white font-bold">{dept.goalCount}</p>
                      </div>
                      <div>
                        <p className="text-[#4B5563] text-[10px]">Progress</p>
                        <p className="text-white font-bold">{dept.avgProgress}%</p>
                      </div>
                      <div>
                        <p className="text-[#4B5563] text-[10px]">Team</p>
                        <p className="text-white font-bold">{dept.employeeCount}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
