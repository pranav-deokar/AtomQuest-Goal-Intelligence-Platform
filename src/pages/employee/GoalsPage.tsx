import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import type { Goal } from '../../lib/database.types';
import GoalCard from '../../components/goals/GoalCard';
import GoalForm from '../../components/goals/GoalForm';
import GoalDetailPanel from '../../components/goals/GoalDetailPanel';
import { GoalCardSkeleton } from '../../components/ui/Skeleton';
import { Plus, Filter, AlertCircle, CheckCircle2 } from 'lucide-react';

export default function GoalsPage() {
  const { profile } = useAuth();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editGoal, setEditGoal] = useState<Goal | null>(null);
  const [viewGoal, setViewGoal] = useState<Goal | null>(null);
  const [filter, setFilter] = useState<string>('all');

  const fetchGoals = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    const { data } = await supabase
      .from('goals')
      .select('*, thrust_area:thrust_areas(*), checkins:goal_checkins(*, comments:checkin_comments(*, author:profiles(*)))')
      .eq('employee_id', profile.id)
      .order('created_at', { ascending: false });
    setGoals(data ?? []);
    setLoading(false);
  }, [profile]);

  useEffect(() => { fetchGoals(); }, [fetchGoals]);

  const totalWeightage = goals.filter((g) => g.status !== 'rejected').reduce((s, g) => s + g.weightage, 0);
  const approvedCount = goals.filter((g) => g.status === 'approved').length;
  const canAddGoal = goals.filter((g) => g.status !== 'rejected').length < 8;

  const filteredGoals = filter === 'all' ? goals : goals.filter((g) => g.status === filter);

  const filters = [
    { key: 'all', label: 'All Goals', count: goals.length },
    { key: 'draft', label: 'Drafts', count: goals.filter((g) => g.status === 'draft').length },
    { key: 'submitted', label: 'Submitted', count: goals.filter((g) => ['submitted', 'under_review'].includes(g.status)).length },
    { key: 'approved', label: 'Approved', count: approvedCount },
    { key: 'rejected', label: 'Rejected', count: goals.filter((g) => g.status === 'rejected').length },
    { key: 'rework', label: 'Rework', count: goals.filter((g) => g.status === 'rework').length },
  ];

  return (
    <div className="p-6 max-w-[1400px]">
      {/* Header row */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          {/* Weightage indicator */}
          <div className="flex items-center gap-2 bg-[#141417] border border-white/[0.06] rounded-lg px-4 py-2">
            {totalWeightage === 100 ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span className="text-emerald-400 text-sm font-medium">Weightage: 100%</span>
              </>
            ) : (
              <>
                <AlertCircle className="w-4 h-4 text-amber-400" />
                <span className="text-amber-300 text-sm">{totalWeightage}% / 100% allocated</span>
              </>
            )}
          </div>
          <div className="text-[#4B5563] text-xs bg-[#141417] border border-white/[0.06] rounded-lg px-3 py-2">
            {goals.filter((g) => g.status !== 'rejected').length} / 8 goals
          </div>
        </div>
        <button
          onClick={() => { setEditGoal(null); setShowForm(true); }}
          disabled={!canAddGoal}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-blue-500/20"
        >
          <Plus className="w-4 h-4" />
          New Goal
        </button>
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-1 mb-6 border-b border-white/[0.06] pb-0">
        {filters.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium transition-all border-b-2 -mb-px ${
              filter === f.key
                ? 'text-white border-blue-400'
                : 'text-[#6B7280] border-transparent hover:text-[#9CA3AF]'
            }`}
          >
            {f.label}
            {f.count > 0 && (
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${filter === f.key ? 'bg-blue-400/20 text-blue-300' : 'bg-white/[0.06] text-[#6B7280]'}`}>
                {f.count}
              </span>
            )}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-2 pb-2">
          <Filter className="w-3.5 h-3.5 text-[#4B5563]" />
          <span className="text-[#4B5563] text-xs">Filter</span>
        </div>
      </div>

      {/* Goals grid */}
      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => <GoalCardSkeleton key={i} />)}
        </div>
      ) : filteredGoals.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 rounded-2xl bg-[#141417] border border-white/[0.06] flex items-center justify-center mb-4">
            <Filter className="w-7 h-7 text-[#374151]" />
          </div>
          <p className="text-white font-medium mb-1">No goals found</p>
          <p className="text-[#4B5563] text-sm">
            {filter === 'all' ? 'Create your first goal to get started.' : `No goals with status "${filter}".`}
          </p>
          {filter === 'all' && canAddGoal && (
            <button
              onClick={() => { setEditGoal(null); setShowForm(true); }}
              className="mt-4 flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm rounded-lg transition-all"
            >
              <Plus className="w-4 h-4" />
              Create Goal
            </button>
          )}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredGoals.map((goal) => (
            <GoalCard
              key={goal.id}
              goal={goal}
              onEdit={(g) => { setEditGoal(g); setShowForm(true); }}
              onView={(g) => setViewGoal(g)}
            />
          ))}
        </div>
      )}

      <GoalForm
        open={showForm}
        onClose={() => { setShowForm(false); setEditGoal(null); }}
        onSaved={fetchGoals}
        editGoal={editGoal}
        existingGoals={goals}
      />

      {viewGoal && (
        <GoalDetailPanel
          goal={viewGoal}
          open={!!viewGoal}
          onClose={() => setViewGoal(null)}
          onEdit={(g) => { setViewGoal(null); setEditGoal(g); setShowForm(true); }}
          onRefresh={fetchGoals}
        />
      )}
    </div>
  );
}
