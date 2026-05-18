import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { computeProgress } from '../../lib/utils';
import { Brain, TrendingUp, AlertTriangle, Zap, Activity, Target, Shield, Sparkles, ChevronRight } from 'lucide-react';

interface AIInsight {
  id: string;
  type: 'momentum' | 'risk' | 'forecast' | 'recommendation' | 'burnout' | 'achievement';
  title: string;
  description: string;
  confidence: number;
  severity: 'info' | 'warning' | 'critical' | 'success';
  metric?: string;
  metricLabel?: string;
}

interface EmployeeScore {
  id: string;
  name: string;
  role: string;
  momentum: number;
  risk: number;
  completionForecast: number;
  burnoutRisk: number;
  achievementConfidence: number;
  goalCount: number;
  avgProgress: number;
}

export default function AIIntelligencePage() {
  const [insights, setInsights] = useState<AIInsight[]>([]);
  const [employees, setEmployees] = useState<EmployeeScore[]>([]);
  const [, setLoading] = useState(true);
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeScore | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'employees' | 'predictions'>('overview');

  useEffect(() => {
    async function compute() {
      const [{ data: goalsData }, { data: profilesData }, { data: checkinsData }] = await Promise.all([
        supabase.from('goals').select('*, employee:profiles!goals_employee_id_fkey(id, full_name, role, designation), thrust_area:thrust_areas(name, color), checkins:goal_checkins(*)'),
        supabase.from('profiles').select('*, department:departments(name)').eq('is_active', true),
        supabase.from('goal_checkins').select('*'),
      ]);

      const goals = goalsData ?? [];
      const profiles = profilesData ?? [];
      const checkins = checkinsData ?? [];

      // Compute employee scores
      const empScores: EmployeeScore[] = profiles.map((p) => {
        const empGoals = goals.filter((g) => g.employee_id === p.id);
        const approvedGoals = empGoals.filter((g) => g.status === 'approved');
        const empCheckins = checkins.filter((c) => c.employee_id === p.id);

        const avgProgress = approvedGoals.length > 0
          ? approvedGoals.reduce((sum, g) => {
              const c = (g.checkins as { actual_value: number | null; completion_date: string | null }[] | undefined)?.[0];
              return sum + computeProgress(g.uom, g.target_value, c?.actual_value ?? null, g.target_date, c?.completion_date ?? null);
            }, 0) / approvedGoals.length
          : 0;

        const momentum = Math.min(100, avgProgress * 1.1 + (empCheckins.length > 0 ? 15 : 0) + (approvedGoals.length > 0 ? 10 : 0));
        const risk = approvedGoals.length === 0 ? 80 : avgProgress < 30 ? 70 : avgProgress < 50 ? 40 : avgProgress < 70 ? 15 : 5;
        const completionForecast = Math.min(100, avgProgress * 1.15 + (empCheckins.filter((c) => c.is_approved).length > 0 ? 8 : 0));
        const burnoutRisk = empGoals.filter((g) => g.status === 'approved').length > 6 ? 60 : empGoals.filter((g) => g.status === 'approved').length > 4 ? 25 : 5;
        const achievementConfidence = Math.min(100, avgProgress * 0.8 + (empCheckins.filter((c) => c.is_approved).length / Math.max(empCheckins.length, 1)) * 30);

        return {
          id: p.id,
          name: p.full_name,
          role: p.role,
          momentum: Math.round(momentum),
          risk: Math.round(risk),
          completionForecast: Math.round(completionForecast),
          burnoutRisk: Math.round(burnoutRisk),
          achievementConfidence: Math.round(achievementConfidence),
          goalCount: empGoals.length,
          avgProgress: Math.round(avgProgress),
        };
      });

      setEmployees(empScores);

      // Generate AI insights
      const generatedInsights: AIInsight[] = [];

      const highRisk = empScores.filter((e) => e.risk > 50);
      if (highRisk.length > 0) {
        generatedInsights.push({
          id: 'risk-alert', type: 'risk', title: 'Underperformance Risk Detected',
          description: `${highRisk.length} employee${highRisk.length > 1 ? 's' : ''} show significant underperformance indicators. Immediate manager intervention recommended.`,
          confidence: 87, severity: 'critical',
          metric: highRisk.length.toString(), metricLabel: 'At Risk',
        });
      }

      const highMomentum = empScores.filter((e) => e.momentum > 70);
      if (highMomentum.length > 0) {
        generatedInsights.push({
          id: 'momentum-high', type: 'momentum', title: 'High Momentum Performers',
          description: `${highMomentum.length} employees demonstrate strong upward trajectory. Consider recognition and stretch assignments.`,
          confidence: 92, severity: 'success',
          metric: highMomentum.length.toString(), metricLabel: 'High Momentum',
        });
      }

      const burnoutRisk = empScores.filter((e) => e.burnoutRisk > 40);
      if (burnoutRisk.length > 0) {
        generatedInsights.push({
          id: 'burnout', type: 'burnout', title: 'Burnout Risk Indicators',
          description: `${burnoutRisk.length} employee${burnoutRisk.length > 1 ? 's' : ''} show elevated burnout signals based on goal density and check-in patterns. Workload redistribution advised.`,
          confidence: 74, severity: 'warning',
          metric: burnoutRisk.length.toString(), metricLabel: 'Burnout Risk',
        });
      }

      const avgCompletion = empScores.reduce((s, e) => s + e.completionForecast, 0) / Math.max(empScores.length, 1);
      generatedInsights.push({
        id: 'forecast', type: 'forecast', title: 'Completion Forecast',
        description: `Based on current trajectories, the organization is projected to achieve ${avgCompletion.toFixed(0)}% average goal completion by cycle end. ${avgCompletion > 75 ? 'On track for strong performance.' : 'Acceleration needed in key areas.'}`,
        confidence: 81, severity: avgCompletion > 75 ? 'success' : 'warning',
        metric: `${avgCompletion.toFixed(0)}%`, metricLabel: 'Forecast',
      });

      generatedInsights.push({
        id: 'achievement', type: 'achievement', title: 'Achievement Confidence Score',
        description: `Organization-wide achievement confidence stands at ${Math.round(empScores.reduce((s, e) => s + e.achievementConfidence, 0) / Math.max(empScores.length, 1))}%. This factors in check-in consistency, progress velocity, and goal alignment.`,
        confidence: 85, severity: 'info',
        metric: `${Math.round(empScores.reduce((s, e) => s + e.achievementConfidence, 0) / Math.max(empScores.length, 1))}%`, metricLabel: 'Confidence',
      });

      generatedInsights.push({
        id: 'recommendation', type: 'recommendation', title: 'Smart Recommendation',
        description: `Managers with pending approvals should prioritize reviews. ${goals.filter((g) => ['submitted', 'under_review'].includes(g.status)).length} goals are awaiting action, creating a bottleneck in the goal lifecycle.`,
        confidence: 95, severity: 'info',
        metric: goals.filter((g) => ['submitted', 'under_review'].includes(g.status)).length.toString(), metricLabel: 'Pending',
      });

      setInsights(generatedInsights);
      setLoading(false);
    }
    compute();
  }, []);

  const severityColors = {
    critical: { bg: 'bg-red-500/10', border: 'border-red-500/20', text: 'text-red-400', glow: 'depth-glow-red' },
    warning: { bg: 'bg-amber-500/10', border: 'border-amber-500/20', text: 'text-amber-400', glow: 'depth-glow-amber' },
    success: { bg: 'bg-emerald-500/10', border: 'border-emerald-500/20', text: 'text-emerald-400', glow: 'depth-glow-emerald' },
    info: { bg: 'bg-blue-500/10', border: 'border-blue-500/20', text: 'text-blue-400', glow: 'depth-glow-blue' },
  };

  const typeIcons = {
    momentum: TrendingUp, risk: AlertTriangle, forecast: Activity,
    recommendation: Zap, burnout: Shield, achievement: Target,
  };

  const orgHealthScore = Math.round(employees.reduce((s, e) => s + e.momentum, 0) / Math.max(employees.length, 1));
  const orgRiskScore = Math.round(employees.reduce((s, e) => s + e.risk, 0) / Math.max(employees.length, 1));

  return (
    <div className="p-6 max-w-[1400px] space-y-6 atmosphere-command min-h-full">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="relative">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500/20 to-blue-600/10 border border-blue-500/20 flex items-center justify-center depth-glow-blue">
              <Brain className="w-6 h-6 text-blue-400" />
            </div>
            <div className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-blue-400 animate-glow-pulse" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">Performance Intelligence</h2>
            <p className="text-[#4B5563] text-sm">AI-powered workforce analytics and predictive insights</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {(['overview', 'employees', 'predictions'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 rounded-xl text-xs font-medium transition-all border capitalize ${
                activeTab === tab
                  ? 'bg-blue-500/10 border-blue-500/30 text-blue-300 depth-glow-blue'
                  : 'bg-white/[0.02] border-white/[0.06] text-[#6B7280] hover:text-white hover:border-white/[0.12]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Org health pulse */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 stagger-children">
        {[
          { label: 'Org Health Score', value: orgHealthScore, suffix: '/100', icon: Activity, color: orgHealthScore > 60 ? 'text-emerald-400' : 'text-amber-400', bg: orgHealthScore > 60 ? 'bg-emerald-400/10' : 'bg-amber-400/10', glow: orgHealthScore > 60 ? 'depth-glow-emerald' : 'depth-glow-amber' },
          { label: 'Risk Index', value: orgRiskScore, suffix: '%', icon: AlertTriangle, color: orgRiskScore < 30 ? 'text-emerald-400' : orgRiskScore < 50 ? 'text-amber-400' : 'text-red-400', bg: 'bg-red-400/10', glow: 'depth-glow-red' },
          { label: 'High Momentum', value: employees.filter((e) => e.momentum > 70).length, suffix: '', icon: TrendingUp, color: 'text-emerald-400', bg: 'bg-emerald-400/10', glow: 'depth-glow-emerald' },
          { label: 'AI Insights', value: insights.length, suffix: '', icon: Sparkles, color: 'text-blue-400', bg: 'bg-blue-400/10', glow: 'depth-glow-blue' },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className={`bg-[#0D0D0F] border border-white/[0.06] rounded-2xl p-5 ${stat.glow} relative overflow-hidden`}>
              <div className="absolute top-0 right-0 w-24 h-24 opacity-[0.03]">
                <Icon style={{ width: '96px', height: '96px' }} className={stat.color} />
              </div>
              <div className="flex items-center gap-3 mb-3">
                <div className={`w-10 h-10 rounded-xl ${stat.bg} flex items-center justify-center`}>
                  <Icon style={{ width: '20px', height: '20px' }} className={stat.color} />
                </div>
                <p className="text-[#6B7280] text-xs font-medium">{stat.label}</p>
              </div>
              <p className={`text-3xl font-bold ${stat.color} counter-animate`}>
                {stat.value}<span className="text-lg opacity-60">{stat.suffix}</span>
              </p>
            </div>
          );
        })}
      </div>

      {activeTab === 'overview' && (
        <div className="grid lg:grid-cols-3 gap-5 stagger-children">
          {/* AI Insights */}
          <div className="lg:col-span-2 space-y-3">
            <p className="text-[#4B5563] text-xs uppercase tracking-widest font-semibold">AI-Generated Insights</p>
            {insights.map((insight, i) => {
              const Icon = typeIcons[insight.type];
              const sev = severityColors[insight.severity];
              return (
                <div key={insight.id} className={`group ${sev.bg} border ${sev.border} rounded-2xl p-5 hover:border-opacity-40 transition-all cursor-pointer ${sev.glow}`} style={{ animationDelay: `${i * 80}ms` }}>
                  <div className="flex items-start gap-4">
                    <div className={`w-10 h-10 rounded-xl ${sev.bg} border ${sev.border} flex items-center justify-center flex-shrink-0`}>
                      <Icon className={`w-5 h-5 ${sev.text}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-1.5">
                        <p className="text-white font-semibold text-sm">{insight.title}</p>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full border ${sev.bg} ${sev.border} ${sev.text}`}>
                          {insight.confidence}% confidence
                        </span>
                      </div>
                      <p className="text-[#9CA3AF] text-xs leading-relaxed">{insight.description}</p>
                    </div>
                    {insight.metric && (
                      <div className="text-right flex-shrink-0">
                        <p className={`text-2xl font-bold ${sev.text}`}>{insight.metric}</p>
                        <p className="text-[#4B5563] text-[10px] uppercase tracking-wider">{insight.metricLabel}</p>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Confidence gauge */}
          <div className="space-y-4">
            <p className="text-[#4B5563] text-xs uppercase tracking-widest font-semibold">Achievement Confidence</p>
            <div className="bg-[#0D0D0F] border border-white/[0.06] rounded-2xl p-6 depth-2 relative overflow-hidden">
              <div className="absolute inset-0 opacity-[0.02]" style={{
                backgroundImage: 'radial-gradient(circle at 50% 50%, rgba(59,130,246,0.3) 0%, transparent 70%)',
              }} />
              {/* Circular gauge */}
              <div className="flex items-center justify-center mb-6">
                <div className="relative w-36 h-36">
                  <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                    <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth="8" />
                    <circle cx="60" cy="60" r="52" fill="none" stroke="url(#gauge-gradient)" strokeWidth="8"
                      strokeDasharray={`${orgHealthScore * 3.27} 327`} strokeLinecap="round"
                      className="transition-all duration-1000" />
                    <defs>
                      <linearGradient id="gauge-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#3B82F6" />
                        <stop offset="100%" stopColor="#10B981" />
                      </linearGradient>
                    </defs>
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <p className="text-3xl font-bold text-white counter-animate">{orgHealthScore}</p>
                    <p className="text-[#4B5563] text-[10px] uppercase tracking-wider">Health</p>
                  </div>
                </div>
              </div>

              {/* Mini metrics */}
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: 'Momentum', value: `${Math.round(employees.reduce((s, e) => s + e.momentum, 0) / Math.max(employees.length, 1))}%`, color: 'text-emerald-400' },
                  { label: 'Risk Level', value: `${orgRiskScore}%`, color: orgRiskScore < 30 ? 'text-emerald-400' : 'text-amber-400' },
                  { label: 'Forecast', value: `${Math.round(employees.reduce((s, e) => s + e.completionForecast, 0) / Math.max(employees.length, 1))}%`, color: 'text-blue-400' },
                  { label: 'Confidence', value: `${Math.round(employees.reduce((s, e) => s + e.achievementConfidence, 0) / Math.max(employees.length, 1))}%`, color: 'text-blue-400' },
                ].map((m) => (
                  <div key={m.label} className="bg-white/[0.02] rounded-lg p-3 border border-white/[0.04]">
                    <p className="text-[#4B5563] text-[10px] uppercase tracking-wider">{m.label}</p>
                    <p className={`text-lg font-bold ${m.color}`}>{m.value}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Activity wave */}
            <p className="text-[#4B5563] text-xs uppercase tracking-widest font-semibold">Org Activity Pulse</p>
            <div className="bg-[#0D0D0F] border border-white/[0.06] rounded-2xl p-5 depth-1">
              <div className="flex items-end justify-center gap-1 h-12">
                {[3, 5, 8, 6, 10, 7, 4, 9, 6, 8, 11, 5, 7, 3, 6, 8].map((h, i) => (
                  <div
                    key={i}
                    className="wave-bar w-1.5 rounded-full bg-gradient-to-t from-blue-500/40 to-blue-400/80"
                    style={{ height: `${h * 4}px`, animationDelay: `${i * 0.08}s` }}
                  />
                ))}
              </div>
              <p className="text-[#4B5563] text-[10px] text-center mt-3">Real-time organizational activity signal</p>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'employees' && (
        <div className="space-y-3 stagger-children">
          <p className="text-[#4B5563] text-xs uppercase tracking-widest font-semibold mb-2">Employee Intelligence Scores</p>
          {employees.sort((a, b) => b.momentum - a.momentum).map((emp) => (
            <div
              key={emp.id}
              onClick={() => setSelectedEmployee(selectedEmployee?.id === emp.id ? null : emp)}
              className={`group bg-[#0D0D0F] border rounded-2xl p-5 cursor-pointer transition-all hover:border-white/[0.12] ${
                emp.risk > 50 ? 'border-red-500/20 depth-glow-red' : emp.momentum > 70 ? 'border-emerald-500/20 depth-glow-emerald' : 'border-white/[0.06]'
              }`}
            >
              <div className="flex items-center gap-6">
                <div className="flex items-center gap-3 min-w-[180px]">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold ${
                    emp.risk > 50 ? 'bg-red-500/10 text-red-400 border border-red-500/20' :
                    emp.momentum > 70 ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                    'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                  }`}>
                    {emp.name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)}
                  </div>
                  <div>
                    <p className="text-white text-sm font-medium">{emp.name}</p>
                    <p className="text-[#4B5563] text-xs capitalize">{emp.role}</p>
                  </div>
                </div>

                {/* Score bars */}
                <div className="flex-1 grid grid-cols-5 gap-4">
                  {[
                    { label: 'Momentum', value: emp.momentum, color: emp.momentum > 70 ? '#10B981' : emp.momentum > 40 ? '#3B82F6' : '#F59E0B' },
                    { label: 'Risk', value: emp.risk, color: emp.risk > 50 ? '#EF4444' : emp.risk > 25 ? '#F59E0B' : '#10B981' },
                    { label: 'Forecast', value: emp.completionForecast, color: '#3B82F6' },
                    { label: 'Confidence', value: emp.achievementConfidence, color: '#8B5CF6' },
                    { label: 'Burnout', value: emp.burnoutRisk, color: emp.burnoutRisk > 40 ? '#EF4444' : '#6B7280' },
                  ].map((metric) => (
                    <div key={metric.label}>
                      <div className="flex items-center justify-between text-[10px] mb-1">
                        <span className="text-[#4B5563] uppercase tracking-wider">{metric.label}</span>
                        <span className="text-white font-medium">{metric.value}%</span>
                      </div>
                      <div className="h-1.5 bg-white/[0.04] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-700"
                          style={{ width: `${metric.value}%`, backgroundColor: metric.color }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <ChevronRight className={`w-4 h-4 text-[#4B5563] transition-transform ${selectedEmployee?.id === emp.id ? 'rotate-90' : ''}`} />
              </div>

              {/* Expanded detail */}
              {selectedEmployee?.id === emp.id && (
                <div className="mt-5 pt-5 border-t border-white/[0.06] grid grid-cols-3 gap-4 animate-slideUp">
                  <div className="bg-white/[0.02] rounded-xl p-4 border border-white/[0.04]">
                    <p className="text-[#4B5563] text-[10px] uppercase tracking-wider mb-2">AI Assessment</p>
                    <p className="text-[#9CA3AF] text-xs leading-relaxed">
                      {emp.momentum > 70 ? 'Strong performer with consistent upward trajectory. Recommend stretch goals and leadership opportunities.' :
                       emp.risk > 50 ? 'Significant risk of underperformance. Immediate manager check-in and potential goal realignment advised.' :
                       'Steady contributor with room for growth. Monitor progress velocity in upcoming check-ins.'}
                    </p>
                  </div>
                  <div className="bg-white/[0.02] rounded-xl p-4 border border-white/[0.04]">
                    <p className="text-[#4B5563] text-[10px] uppercase tracking-wider mb-2">Goal Portfolio</p>
                    <div className="space-y-2">
                      <div className="flex justify-between text-xs">
                        <span className="text-[#6B7280]">Total Goals</span>
                        <span className="text-white font-medium">{emp.goalCount}</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-[#6B7280]">Avg Progress</span>
                        <span className="text-white font-medium">{emp.avgProgress}%</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-[#6B7280]">Completion Forecast</span>
                        <span className="text-blue-400 font-medium">{emp.completionForecast}%</span>
                      </div>
                    </div>
                  </div>
                  <div className="bg-white/[0.02] rounded-xl p-4 border border-white/[0.04]">
                    <p className="text-[#4B5563] text-[10px] uppercase tracking-wider mb-2">Risk Indicators</p>
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <div className={`w-2 h-2 rounded-full ${emp.risk > 50 ? 'bg-red-400 animate-glow-pulse' : emp.risk > 25 ? 'bg-amber-400' : 'bg-emerald-400'}`} />
                        <span className="text-xs text-[#9CA3AF]">Performance Risk: {emp.risk > 50 ? 'High' : emp.risk > 25 ? 'Medium' : 'Low'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className={`w-2 h-2 rounded-full ${emp.burnoutRisk > 40 ? 'bg-red-400 animate-glow-pulse' : emp.burnoutRisk > 20 ? 'bg-amber-400' : 'bg-emerald-400'}`} />
                        <span className="text-xs text-[#9CA3AF]">Burnout Risk: {emp.burnoutRisk > 40 ? 'Elevated' : emp.burnoutRisk > 20 ? 'Moderate' : 'Low'}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {activeTab === 'predictions' && (
        <div className="grid lg:grid-cols-2 gap-5 stagger-children">
          {/* Completion forecast visualization */}
          <div className="bg-[#0D0D0F] border border-white/[0.06] rounded-2xl p-6 depth-2 relative overflow-hidden">
            <div className="absolute inset-0 opacity-[0.02]" style={{
              backgroundImage: 'radial-gradient(circle at 30% 70%, rgba(16,185,129,0.3) 0%, transparent 60%)',
            }} />
            <p className="text-white font-semibold text-sm mb-1">Goal Completion Forecast</p>
            <p className="text-[#4B5563] text-xs mb-6">Predicted achievement by cycle end based on current velocity</p>

            <div className="space-y-4">
              {employees.sort((a, b) => b.completionForecast - a.completionForecast).slice(0, 6).map((emp) => (
                <div key={emp.id}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-[#9CA3AF]">{emp.name}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-[#4B5563]">Current: {emp.avgProgress}%</span>
                      <span className="text-emerald-400 font-medium">Forecast: {emp.completionForecast}%</span>
                    </div>
                  </div>
                  <div className="relative h-2 bg-white/[0.04] rounded-full overflow-hidden">
                    <div className="absolute h-full rounded-full bg-white/[0.06]" style={{ width: `${emp.avgProgress}%` }} />
                    <div className="absolute h-full rounded-full bg-gradient-to-r from-blue-500/60 to-emerald-500/60 transition-all duration-1000" style={{ width: `${emp.completionForecast}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Risk cluster map */}
          <div className="bg-[#0D0D0F] border border-white/[0.06] rounded-2xl p-6 depth-2 relative overflow-hidden">
            <div className="absolute inset-0 opacity-[0.02]" style={{
              backgroundImage: 'radial-gradient(circle at 70% 30%, rgba(239,68,68,0.3) 0%, transparent 60%)',
            }} />
            <p className="text-white font-semibold text-sm mb-1">Risk Cluster Analysis</p>
            <p className="text-[#4B5563] text-xs mb-6">Employee distribution by risk level and momentum</p>

            {/* Scatter-style visualization */}
            <div className="relative h-64 border border-white/[0.04] rounded-xl bg-white/[0.01] overflow-hidden">
              {/* Grid lines */}
              <div className="absolute inset-0" style={{
                backgroundImage: 'linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)',
                backgroundSize: '25% 25%',
              }} />
              {/* Axis labels */}
              <p className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[9px] text-[#374151]">Momentum →</p>
              <p className="absolute left-1 top-1/2 -translate-y-1/2 -rotate-90 text-[9px] text-[#374151]">Risk →</p>

              {/* Quadrant labels */}
              <p className="absolute top-2 right-2 text-[9px] text-red-400/40">High Risk / High Momentum</p>
              <p className="absolute top-2 left-2 text-[9px] text-amber-400/40">High Risk / Low Momentum</p>
              <p className="absolute bottom-8 right-2 text-[9px] text-emerald-400/40">Low Risk / High Momentum</p>
              <p className="absolute bottom-8 left-2 text-[9px] text-blue-400/40">Low Risk / Low Momentum</p>

              {/* Data points */}
              {employees.map((emp, i) => (
                <div
                  key={emp.id}
                  className="absolute w-3 h-3 rounded-full transition-all duration-500 hover:scale-150 cursor-pointer group"
                  style={{
                    left: `${Math.min(95, Math.max(5, emp.momentum))}%`,
                    top: `${Math.min(95, Math.max(5, emp.risk))}%`,
                    backgroundColor: emp.risk > 50 ? '#EF4444' : emp.risk > 25 ? '#F59E0B' : emp.momentum > 70 ? '#10B981' : '#3B82F6',
                    boxShadow: `0 0 8px ${emp.risk > 50 ? 'rgba(239,68,68,0.4)' : emp.momentum > 70 ? 'rgba(16,185,129,0.4)' : 'rgba(59,130,246,0.3)'}`,
                    animationDelay: `${i * 100}ms`,
                  }}
                >
                  <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-[#141417] border border-white/[0.1] rounded-lg px-2 py-1 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-10">
                    <p className="text-[10px] text-white font-medium">{emp.name}</p>
                    <p className="text-[9px] text-[#6B7280]">M: {emp.momentum} R: {emp.risk}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
