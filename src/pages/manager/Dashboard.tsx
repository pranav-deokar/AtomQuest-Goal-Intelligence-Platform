import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import type { Goal, Profile } from '../../lib/database.types';
import { computeProgress, formatDate } from '../../lib/utils';
import ProgressBar from '../../components/ui/ProgressBar';
import { GoalCardSkeleton } from '../../components/ui/Skeleton';
import { Users, ClipboardList, TrendingUp, CheckCircle, ArrowRight, Clock, AlertCircle } from 'lucide-react';
import { getInitials } from '../../lib/utils';

interface ManagerDashboardProps {
  onNavigate: (view: string) => void;
}

export default function ManagerDashboard({ onNavigate }: ManagerDashboardProps) {
  const { profile } = useAuth();
  const [teamGoals, setTeamGoals] = useState<Goal[]>([]);
  const [teamMembers, setTeamMembers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    Promise.all([
      supabase
        .from('goals')
        .select('*, employee:profiles!goals_employee_id_fkey(*), thrust_area:thrust_areas(*), checkins:goal_checkins(*)')
        .eq('manager_id', profile.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('profiles')
        .select('*, department:departments(*)')
        .eq('manager_id', profile.id)
        .eq('is_active', true),
    ]).then(([{ data: goalsData }, { data: membersData }]) => {
      setTeamGoals(goalsData ?? []);
      setTeamMembers(membersData ?? []);
      setLoading(false);
    });
  }, [profile]);

  const pendingApprovals = teamGoals.filter((g) => ['submitted', 'under_review'].includes(g.status));
  const approvedGoals = teamGoals.filter((g) => g.status === 'approved');

  const teamProgress = approvedGoals.length > 0
    ? approvedGoals.reduce((sum, goal) => {
        const c = goal.checkins?.[0];
        return sum + (c ? computeProgress(goal.uom, goal.target_value, c.actual_value, goal.target_date, c.completion_date) : 0);
      }, 0) / approvedGoals.length
    : 0;

  const stats = [
    { label: 'Team Members', value: teamMembers.length, icon: Users, color: 'text-blue-400', bg: 'bg-blue-400/10' },
    { label: 'Pending Approvals', value: pendingApprovals.length, icon: ClipboardList, color: 'text-amber-400', bg: 'bg-amber-400/10', urgent: pendingApprovals.length > 0 },
    { label: 'Avg Team Progress', value: `${teamProgress.toFixed(1)}%`, icon: TrendingUp, color: 'text-emerald-400', bg: 'bg-emerald-400/10' },
    { label: 'Approved Goals', value: approvedGoals.length, icon: CheckCircle, color: 'text-emerald-400', bg: 'bg-emerald-400/10' },
  ];

  // Group goals by employee
  const goalsByEmployee = teamMembers.reduce<Record<string, { member: Profile; goals: Goal[] }>>(
    (acc, member) => {
      acc[member.id] = {
        member,
        goals: teamGoals.filter((g) => g.employee_id === member.id),
      };
      return acc;
    },
    {}
  );

  return (
    <div className="p-6 space-y-6 max-w-[1400px]">
      <div>
        <h2 className="text-xl font-semibold text-white">Team Overview</h2>
        <p className="text-[#6B7280] text-sm mt-0.5">Monitor your team's goal progress and pending actions</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className={`bg-[#141417] border rounded-xl p-4 hover:border-white/[0.12] transition-all ${stat.urgent ? 'border-amber-500/30' : 'border-white/[0.06]'}`}>
              <div className="flex items-center gap-3 mb-3">
                <div className={`w-9 h-9 rounded-lg ${stat.bg} flex items-center justify-center`}>
                  <Icon style={{ width: '18px', height: '18px' }} className={stat.color} />
                </div>
                <p className="text-[#6B7280] text-xs">{stat.label}</p>
                {stat.urgent && <AlertCircle className="w-3.5 h-3.5 text-amber-400 ml-auto" />}
              </div>
              <p className="text-white text-2xl font-bold">{stat.value}</p>
            </div>
          );
        })}
      </div>

      {/* Pending approvals banner */}
      {pendingApprovals.length > 0 && (
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Clock className="w-5 h-5 text-amber-400" />
            <div>
              <p className="text-amber-300 font-medium text-sm">{pendingApprovals.length} goal submission{pendingApprovals.length > 1 ? 's' : ''} awaiting your review</p>
              <p className="text-amber-400/60 text-xs mt-0.5">Review and approve to unblock your team</p>
            </div>
          </div>
          <button
            onClick={() => onNavigate('approvals')}
            className="flex items-center gap-2 px-4 py-2 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-sm rounded-lg transition-all"
          >
            Review Now <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Team members progress */}
      <div className="bg-[#141417] border border-white/[0.06] rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
          <p className="text-white font-medium text-sm">Team Members</p>
          <button onClick={() => onNavigate('team-goals')} className="flex items-center gap-1 text-blue-400 text-xs hover:text-blue-300">
            Full view <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        {loading ? (
          <div className="p-4 space-y-3">
            {[1, 2, 3].map((i) => <GoalCardSkeleton key={i} />)}
          </div>
        ) : teamMembers.length === 0 ? (
          <div className="py-12 text-center">
            <Users className="w-8 h-8 text-[#374151] mx-auto mb-2" />
            <p className="text-[#4B5563] text-sm">No team members found</p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.04]">
            {Object.values(goalsByEmployee).map(({ member, goals: memberGoals }) => {
              const approvedMemberGoals = memberGoals.filter((g) => g.status === 'approved');
              const pendingMemberGoals = memberGoals.filter((g) => ['submitted', 'under_review'].includes(g.status));
              const memberProgress = approvedMemberGoals.length > 0
                ? approvedMemberGoals.reduce((sum, g) => {
                    const c = g.checkins?.[0];
                    return sum + (c ? computeProgress(g.uom, g.target_value, c.actual_value, g.target_date, c.completion_date) : 0);
                  }, 0) / approvedMemberGoals.length
                : 0;

              return (
                <div key={member.id} className="px-5 py-4 hover:bg-white/[0.02] transition-colors">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500/20 to-blue-500/5 border border-blue-500/20 flex items-center justify-center text-blue-400 text-xs font-bold flex-shrink-0">
                        {getInitials(member.full_name)}
                      </div>
                      <div>
                        <p className="text-white text-sm font-medium">{member.full_name}</p>
                        <p className="text-[#4B5563] text-xs">{member.designation ?? 'Employee'}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 text-xs">
                      <div className="text-right">
                        <p className="text-[#4B5563]">Goals</p>
                        <p className="text-white font-medium">{memberGoals.length}</p>
                      </div>
                      {pendingMemberGoals.length > 0 && (
                        <span className="text-amber-400 bg-amber-400/10 border border-amber-400/20 px-2 py-0.5 rounded-full">
                          {pendingMemberGoals.length} pending
                        </span>
                      )}
                    </div>
                  </div>

                  {approvedMemberGoals.length > 0 && (
                    <div className="mt-3 pl-12">
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="text-[#4B5563]">Overall progress</span>
                        <span className="text-white font-medium">{memberProgress.toFixed(0)}%</span>
                      </div>
                      <ProgressBar value={memberProgress} size="sm" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recent team goal activity */}
      <div className="bg-[#141417] border border-white/[0.06] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.06]">
          <p className="text-white font-medium text-sm">Recent Goal Activity</p>
        </div>
        <div className="divide-y divide-white/[0.04]">
          {teamGoals.slice(0, 5).map((goal) => (
            <div key={goal.id} className="px-5 py-3 flex items-center justify-between hover:bg-white/[0.02] transition-colors">
              <div className="flex-1 min-w-0">
                <p className="text-white text-sm font-medium truncate">{goal.title}</p>
                <p className="text-[#4B5563] text-xs mt-0.5">
                  {(goal.employee as Profile | undefined)?.full_name ?? ''} · {formatDate(goal.updated_at)}
                </p>
              </div>
              <span className={`text-xs px-2 py-0.5 rounded-full border flex-shrink-0 ml-4 ${
                goal.status === 'approved' ? 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20' :
                goal.status === 'submitted' ? 'text-blue-400 bg-blue-400/10 border-blue-400/20' :
                'text-amber-400 bg-amber-400/10 border-amber-400/20'
              }`}>
                {goal.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
