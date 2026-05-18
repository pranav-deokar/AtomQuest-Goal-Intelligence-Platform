import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { computeProgress } from '../../lib/utils';
import ProgressBar from '../../components/ui/ProgressBar';
import { Target, Users, Building2, TrendingUp, CheckCircle, Clock, AlertTriangle, ArrowRight, Zap } from 'lucide-react';

interface AdminDashboardProps {
  onNavigate: (view: string) => void;
}

interface DashboardStats {
  totalEmployees: number;
  totalGoals: number;
  approvedGoals: number;
  pendingApprovals: number;
  avgProgress: number;
  totalDepartments: number;
  checkinsCompleted: number;
  escalations: number;
}

export default function AdminDashboard({ onNavigate }: AdminDashboardProps) {
  const [stats, setStats] = useState<DashboardStats>({
    totalEmployees: 0, totalGoals: 0, approvedGoals: 0, pendingApprovals: 0,
    avgProgress: 0, totalDepartments: 0, checkinsCompleted: 0, escalations: 0,
  });
  const [recentGoals, setRecentGoals] = useState<{ title: string; employee_name: string; status: string; updated_at: string }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'employee'),
      supabase.from('goals').select('id, status, uom, target_value, target_date, checkins:goal_checkins(actual_value, completion_date)', { count: 'exact' }),
      supabase.from('departments').select('id', { count: 'exact', head: true }),
      supabase.from('goal_checkins').select('id', { count: 'exact', head: true }).eq('is_approved', true),
      supabase.from('escalation_logs').select('id', { count: 'exact', head: true }).eq('status', 'open'),
      supabase.from('goals').select('title, status, updated_at, employee:profiles!goals_employee_id_fkey(full_name)').order('updated_at', { ascending: false }).limit(8),
    ]).then(([empsRes, goalsRes, depsRes, checkinsRes, escalRes, recentRes]) => {
      const goals = goalsRes.data ?? [];
      const approved = goals.filter((g) => g.status === 'approved');
      const pending = goals.filter((g) => ['submitted', 'under_review'].includes(g.status));
      const avgP = approved.length > 0
        ? approved.reduce((sum, g) => {
            const c = (g.checkins as { actual_value: number | null; completion_date: string | null }[] | undefined)?.[0];
            return sum + computeProgress(g.uom as never, g.target_value, c?.actual_value ?? null, g.target_date, c?.completion_date ?? null);
          }, 0) / approved.length
        : 0;

      setStats({
        totalEmployees: empsRes.count ?? 0,
        totalGoals: goalsRes.count ?? 0,
        approvedGoals: approved.length,
        pendingApprovals: pending.length,
        avgProgress: avgP,
        totalDepartments: depsRes.count ?? 0,
        checkinsCompleted: checkinsRes.count ?? 0,
        escalations: escalRes.count ?? 0,
      });

      setRecentGoals(
        (recentRes.data ?? []).map((g) => ({
          title: g.title,
          employee_name: (g.employee as { full_name?: string } | null)?.full_name ?? '—',
          status: g.status,
          updated_at: g.updated_at,
        }))
      );
      setLoading(false);
    });
  }, []);

  const metricCards = [
    { label: 'Total Employees', value: stats.totalEmployees, icon: Users, color: 'text-blue-400', bg: 'bg-blue-400/10', action: () => onNavigate('organization') },
    { label: 'Total Goals', value: stats.totalGoals, icon: Target, color: 'text-emerald-400', bg: 'bg-emerald-400/10', action: () => onNavigate('all-goals') },
    { label: 'Pending Approvals', value: stats.pendingApprovals, icon: Clock, color: 'text-amber-400', bg: 'bg-amber-400/10', urgent: stats.pendingApprovals > 0, action: () => onNavigate('all-goals') },
    { label: 'Avg Progress', value: `${stats.avgProgress.toFixed(1)}%`, icon: TrendingUp, color: 'text-emerald-400', bg: 'bg-emerald-400/10', action: () => onNavigate('analytics') },
    { label: 'Departments', value: stats.totalDepartments, icon: Building2, color: 'text-blue-400', bg: 'bg-blue-400/10', action: () => onNavigate('organization') },
    { label: 'Check-ins Done', value: stats.checkinsCompleted, icon: CheckCircle, color: 'text-emerald-400', bg: 'bg-emerald-400/10', action: () => onNavigate('all-goals') },
    { label: 'Open Escalations', value: stats.escalations, icon: AlertTriangle, color: 'text-red-400', bg: 'bg-red-400/10', urgent: stats.escalations > 0, action: () => onNavigate('escalations') },
    { label: 'Approved Goals', value: stats.approvedGoals, icon: Zap, color: 'text-blue-400', bg: 'bg-blue-400/10', action: () => onNavigate('analytics') },
  ];

  return (
    <div className="p-6 space-y-6 max-w-[1400px]">
      <div>
        <h2 className="text-xl font-semibold text-white">Organization Overview</h2>
        <p className="text-[#6B7280] text-sm mt-0.5">Real-time visibility into goal progress across the organization</p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {metricCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              onClick={card.action}
              className={`bg-[#141417] border rounded-xl p-4 text-left hover:border-white/[0.16] transition-all group ${
                card.urgent ? 'border-amber-500/30' : 'border-white/[0.06]'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div className={`w-9 h-9 rounded-lg ${card.bg} flex items-center justify-center`}>
                  <Icon style={{ width: '18px', height: '18px' }} className={card.color} />
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[#4B5563] opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
              <p className="text-white text-2xl font-bold mb-0.5">{loading ? '—' : card.value}</p>
              <p className="text-[#6B7280] text-xs">{card.label}</p>
            </button>
          );
        })}
      </div>

      {/* Overall progress */}
      {!loading && (
        <div className="bg-[#141417] border border-white/[0.06] rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-white font-medium text-sm">Organization Average Achievement</p>
              <p className="text-[#4B5563] text-xs mt-0.5">Across all approved goals with check-ins</p>
            </div>
            <span className="text-white font-bold text-2xl">{stats.avgProgress.toFixed(1)}%</span>
          </div>
          <ProgressBar value={stats.avgProgress} size="lg" />
          <div className="mt-4 grid grid-cols-3 gap-4 text-sm">
            <div className="text-center">
              <p className="text-white font-semibold text-lg">{stats.approvedGoals}</p>
              <p className="text-[#4B5563] text-xs">Approved goals</p>
            </div>
            <div className="text-center">
              <p className="text-white font-semibold text-lg">{stats.checkinsCompleted}</p>
              <p className="text-[#4B5563] text-xs">Check-ins reviewed</p>
            </div>
            <div className="text-center">
              <p className="text-white font-semibold text-lg">{stats.totalEmployees}</p>
              <p className="text-[#4B5563] text-xs">Active employees</p>
            </div>
          </div>
        </div>
      )}

      {/* Quick actions */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Command Center', sub: 'Operational intelligence', action: () => onNavigate('command-center'), color: 'border-blue-500/20 hover:border-blue-500/40' },
          { label: 'AI Intelligence', sub: 'Predictive workforce analytics', action: () => onNavigate('intelligence'), color: 'border-emerald-500/20 hover:border-emerald-500/40' },
          { label: 'Analytics', sub: 'Performance insights', action: () => onNavigate('analytics'), color: 'border-blue-500/20 hover:border-blue-500/40' },
          { label: 'Audit Trail', sub: 'Review change history', action: () => onNavigate('audit'), color: 'border-amber-500/20 hover:border-amber-500/40' },
        ].map((item) => (
          <button
            key={item.label}
            onClick={item.action}
            className={`bg-[#141417] border ${item.color} rounded-xl p-4 text-left transition-all group hover:bg-white/[0.02]`}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-white text-sm font-medium">{item.label}</p>
                <p className="text-[#4B5563] text-xs mt-0.5">{item.sub}</p>
              </div>
              <ArrowRight className="w-4 h-4 text-[#4B5563] group-hover:text-white transition-colors" />
            </div>
          </button>
        ))}
      </div>

      {/* Recent goal activity */}
      <div className="bg-[#141417] border border-white/[0.06] rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
          <p className="text-white font-medium text-sm">Recent Goal Activity</p>
          <button onClick={() => onNavigate('all-goals')} className="flex items-center gap-1 text-blue-400 text-xs hover:text-blue-300">
            View all <ArrowRight className="w-3 h-3" />
          </button>
        </div>
        <div className="divide-y divide-white/[0.04]">
          {recentGoals.map((g, i) => (
            <div key={i} className="px-5 py-3 flex items-center justify-between hover:bg-white/[0.02]">
              <div>
                <p className="text-white text-sm">{g.title}</p>
                <p className="text-[#4B5563] text-xs mt-0.5">{g.employee_name}</p>
              </div>
              <span className={`text-xs px-2 py-0.5 rounded-full border flex-shrink-0 ${
                g.status === 'approved' ? 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20' :
                g.status === 'submitted' ? 'text-blue-400 bg-blue-400/10 border-blue-400/20' :
                g.status === 'draft' ? 'text-gray-400 bg-gray-400/10 border-gray-400/20' :
                'text-amber-400 bg-amber-400/10 border-amber-400/20'
              }`}>
                {g.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
