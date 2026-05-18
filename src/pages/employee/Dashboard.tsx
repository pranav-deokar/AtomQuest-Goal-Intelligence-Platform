import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import type { Goal, GoalCheckin } from '../../lib/database.types';
import { computeProgress, getCheckinPeriodLabel, formatDate } from '../../lib/utils';
import ProgressBar from '../../components/ui/ProgressBar';
import { GoalCardSkeleton } from '../../components/ui/Skeleton';
import { Target, TrendingUp, CheckCircle, Clock, AlertCircle, ArrowRight, Zap } from 'lucide-react';

interface EmployeeDashboardProps {
  onNavigate: (view: string) => void;
}

export default function EmployeeDashboard({ onNavigate }: EmployeeDashboardProps) {
  const { profile } = useAuth();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [checkins, setCheckins] = useState<GoalCheckin[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    Promise.all([
      supabase
        .from('goals')
        .select('*, thrust_area:thrust_areas(*), checkins:goal_checkins(*)')
        .eq('employee_id', profile.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('goal_checkins')
        .select('*, goal:goals(title)')
        .eq('employee_id', profile.id)
        .order('created_at', { ascending: false })
        .limit(5),
    ]).then(([{ data: goalsData }, { data: checkinsData }]) => {
      setGoals(goalsData ?? []);
      setCheckins(checkinsData ?? []);
      setLoading(false);
    });
  }, [profile]);

  const approvedGoals = goals.filter((g) => g.status === 'approved');
  const pendingGoals = goals.filter((g) => ['draft', 'rework'].includes(g.status));
  const submittedGoals = goals.filter((g) => ['submitted', 'under_review'].includes(g.status));
  const totalWeightage = goals.filter((g) => g.status !== 'rejected').reduce((s, g) => s + g.weightage, 0);

  const overallProgress = approvedGoals.length > 0
    ? approvedGoals.reduce((sum, goal) => {
        const checkin = goal.checkins?.[0];
        const p = checkin ? computeProgress(goal.uom, goal.target_value, checkin.actual_value, goal.target_date, checkin.completion_date) : 0;
        return sum + (p * goal.weightage / 100);
      }, 0)
    : 0;

  const stats = [
    { label: 'Total Goals', value: goals.length, sub: `${approvedGoals.length} approved`, icon: Target, color: 'text-blue-400', bg: 'bg-blue-400/10' },
    { label: 'Overall Progress', value: `${overallProgress.toFixed(1)}%`, sub: 'Weighted avg', icon: TrendingUp, color: 'text-emerald-400', bg: 'bg-emerald-400/10' },
    { label: 'Total Weightage', value: `${totalWeightage}%`, sub: totalWeightage < 100 ? `${100 - totalWeightage}% remaining` : 'Complete', icon: CheckCircle, color: totalWeightage === 100 ? 'text-emerald-400' : 'text-amber-400', bg: totalWeightage === 100 ? 'bg-emerald-400/10' : 'bg-amber-400/10' },
    { label: 'Pending Action', value: pendingGoals.length + submittedGoals.length, sub: `${pendingGoals.length} drafts, ${submittedGoals.length} under review`, icon: Clock, color: 'text-amber-400', bg: 'bg-amber-400/10' },
  ];

  return (
    <div className="p-6 space-y-6 max-w-[1400px]">
      {/* Welcome */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white">
            Hello, {profile?.full_name?.split(' ')[0]}
          </h2>
          <p className="text-[#6B7280] text-sm mt-0.5">Here's your goal performance overview</p>
        </div>
        {totalWeightage < 100 && (
          <div className="flex items-center gap-2 bg-amber-500/10 border border-amber-500/20 rounded-lg px-4 py-2">
            <AlertCircle className="w-4 h-4 text-amber-400" />
            <span className="text-amber-300 text-sm">Weightage incomplete: {totalWeightage}% / 100%</span>
          </div>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="bg-[#141417] border border-white/[0.06] rounded-xl p-4 hover:border-white/[0.12] transition-all">
              <div className="flex items-center gap-3 mb-3">
                <div className={`w-9 h-9 rounded-lg ${stat.bg} flex items-center justify-center`}>
                  <Icon className={`w-4.5 h-4.5 ${stat.color}`} style={{ width: '18px', height: '18px' }} />
                </div>
                <p className="text-[#6B7280] text-xs">{stat.label}</p>
              </div>
              <p className="text-white text-2xl font-bold mb-0.5">{stat.value}</p>
              <p className="text-[#4B5563] text-xs">{stat.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Overall progress bar */}
      {approvedGoals.length > 0 && (
        <div className="bg-[#141417] border border-white/[0.06] rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-white font-medium text-sm">Overall Achievement Progress</p>
              <p className="text-[#4B5563] text-xs mt-0.5">Weighted across all approved goals</p>
            </div>
            <span className="text-white font-bold text-2xl">{overallProgress.toFixed(1)}%</span>
          </div>
          <ProgressBar value={overallProgress} size="lg" showLabel={false} />

          <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
            {approvedGoals.slice(0, 4).map((goal) => {
              const checkin = goal.checkins?.[0];
              const p = checkin ? computeProgress(goal.uom, goal.target_value, checkin.actual_value, goal.target_date, checkin.completion_date) : 0;
              return (
                <div key={goal.id} className="space-y-1.5">
                  <p className="text-[#6B7280] text-[11px] truncate">{goal.title}</p>
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-[#4B5563]">{goal.weightage}% weight</span>
                    <span className="text-white">{p.toFixed(0)}%</span>
                  </div>
                  <ProgressBar value={p} size="sm" />
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Recent Goals */}
        <div className="bg-[#141417] border border-white/[0.06] rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
            <p className="text-white font-medium text-sm">Recent Goals</p>
            <button onClick={() => onNavigate('goals')} className="flex items-center gap-1 text-blue-400 text-xs hover:text-blue-300 transition-colors">
              View all <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <div className="divide-y divide-white/[0.04]">
            {loading ? (
              <div className="p-4 space-y-3">
                <GoalCardSkeleton />
              </div>
            ) : goals.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <Target className="w-8 h-8 text-[#374151] mx-auto mb-2" />
                <p className="text-[#4B5563] text-sm">No goals yet</p>
                <button onClick={() => onNavigate('goals')} className="mt-3 text-blue-400 text-sm hover:text-blue-300">
                  Create your first goal
                </button>
              </div>
            ) : (
              goals.slice(0, 4).map((goal) => {
                const checkin = goal.checkins?.[0];
                const p = checkin ? computeProgress(goal.uom, goal.target_value, checkin.actual_value, goal.target_date, checkin.completion_date) : 0;
                return (
                  <div key={goal.id} className="px-5 py-3 hover:bg-white/[0.02] transition-colors">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-white text-sm font-medium truncate">{goal.title}</p>
                        <p className="text-[#4B5563] text-xs mt-0.5">{goal.weightage}% weightage</p>
                      </div>
                      <span className={`text-xs px-2 py-0.5 rounded-full border flex-shrink-0 ${
                        goal.status === 'approved' ? 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20' :
                        goal.status === 'submitted' ? 'text-blue-400 bg-blue-400/10 border-blue-400/20' :
                        goal.status === 'draft' ? 'text-gray-400 bg-gray-400/10 border-gray-400/20' :
                        goal.status === 'rejected' ? 'text-red-400 bg-red-400/10 border-red-400/20' :
                        'text-amber-400 bg-amber-400/10 border-amber-400/20'
                      }`}>
                        {goal.status.charAt(0).toUpperCase() + goal.status.slice(1)}
                      </span>
                    </div>
                    {goal.status === 'approved' && (
                      <ProgressBar value={p} size="sm" className="mt-2" />
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Recent Check-ins */}
        <div className="bg-[#141417] border border-white/[0.06] rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
            <p className="text-white font-medium text-sm">Check-in History</p>
            <button onClick={() => onNavigate('checkins')} className="flex items-center gap-1 text-blue-400 text-xs hover:text-blue-300 transition-colors">
              Manage <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <div className="divide-y divide-white/[0.04]">
            {checkins.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <Zap className="w-8 h-8 text-[#374151] mx-auto mb-2" />
                <p className="text-[#4B5563] text-sm">No check-ins submitted yet</p>
                <button onClick={() => onNavigate('checkins')} className="mt-3 text-blue-400 text-sm hover:text-blue-300">
                  Start Q1 check-in
                </button>
              </div>
            ) : (
              checkins.map((c) => (
                <div key={c.id} className="px-5 py-3 hover:bg-white/[0.02] transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-white text-sm font-medium truncate">{(c.goal as { title?: string } | null)?.title ?? '—'}</p>
                      <p className="text-[#4B5563] text-xs mt-0.5">{getCheckinPeriodLabel(c.period)}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-white text-sm font-mono">{c.computed_progress ?? 0}%</p>
                      <p className="text-[#4B5563] text-xs">{formatDate(c.submitted_at)}</p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
