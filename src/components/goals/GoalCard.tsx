import { Pencil, Lock, Share2, ChevronRight } from 'lucide-react';
import type { Goal } from '../../lib/database.types';
import { getStatusLabel, getStatusColor, getUomLabel, formatDate, computeProgress } from '../../lib/utils';
import { Badge } from '../ui/Badge';
import ProgressBar from '../ui/ProgressBar';

interface GoalCardProps {
  goal: Goal;
  onEdit?: (goal: Goal) => void;
  onView?: (goal: Goal) => void;
  showEmployee?: boolean;
  compact?: boolean;
}

export default function GoalCard({ goal, onEdit, onView, showEmployee, compact }: GoalCardProps) {
  const latestCheckin = goal.checkins?.[0];
  const progress = latestCheckin
    ? computeProgress(goal.uom, goal.target_value, latestCheckin.actual_value, goal.target_date, latestCheckin.completion_date)
    : 0;

  const thrustColor = (goal.thrust_area as { color?: string } | undefined)?.color ?? '#4B5563';

  return (
    <div
      className="group bg-[#141417] border border-white/[0.06] rounded-xl p-5 hover:border-white/[0.12] transition-all duration-200 cursor-pointer relative overflow-hidden"
      onClick={() => onView?.(goal)}
    >
      {/* Thrust area accent */}
      <div
        className="absolute top-0 left-0 right-0 h-0.5 rounded-t-xl opacity-60"
        style={{ background: `linear-gradient(90deg, ${thrustColor}40, transparent)` }}
      />

      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-2 flex-wrap">
          <Badge className={getStatusColor(goal.status)}>{getStatusLabel(goal.status)}</Badge>
          {goal.is_locked && (
            <span className="inline-flex items-center gap-1 text-[10px] text-amber-400 bg-amber-400/10 border border-amber-400/20 px-1.5 py-0.5 rounded-full">
              <Lock className="w-2.5 h-2.5" /> Locked
            </span>
          )}
          {goal.is_shared && (
            <span className="inline-flex items-center gap-1 text-[10px] text-blue-400 bg-blue-400/10 border border-blue-400/20 px-1.5 py-0.5 rounded-full">
              <Share2 className="w-2.5 h-2.5" /> Shared
            </span>
          )}
        </div>
        <span className="text-[#6B7280] text-xs font-mono flex-shrink-0">{goal.weightage}%</span>
      </div>

      {showEmployee && goal.employee && (
        <p className="text-[#6B7280] text-xs mb-1.5 font-medium">{goal.employee.full_name}</p>
      )}

      <h3 className="text-white text-sm font-semibold mb-1 line-clamp-2 leading-snug group-hover:text-blue-100 transition-colors">
        {goal.title}
      </h3>

      {!compact && goal.description && (
        <p className="text-[#6B7280] text-xs leading-relaxed mb-3 line-clamp-2">{goal.description}</p>
      )}

      <div className="flex items-center gap-3 text-xs text-[#4B5563] mb-3">
        {goal.thrust_area && (
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: thrustColor }} />
            {goal.thrust_area.name}
          </span>
        )}
        <span className="text-[#374151]">·</span>
        <span>{getUomLabel(goal.uom).split(' (')[0]}</span>
        {goal.target_value && (
          <>
            <span className="text-[#374151]">·</span>
            <span>Target: {goal.target_value.toLocaleString()}</span>
          </>
        )}
        {goal.target_date && (
          <>
            <span className="text-[#374151]">·</span>
            <span>Due: {formatDate(goal.target_date)}</span>
          </>
        )}
      </div>

      {latestCheckin && (
        <div className="mb-3">
          <div className="flex justify-between text-xs mb-1">
            <span className="text-[#6B7280]">Progress</span>
            <span className="text-white font-medium">{progress.toFixed(0)}%</span>
          </div>
          <ProgressBar value={progress} size="sm" />
        </div>
      )}

      <div className="flex items-center justify-between">
        <span className="text-[#374151] text-[10px]">
          Updated {formatDate(goal.updated_at)}
        </span>
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {onEdit && !goal.is_locked && ['draft', 'rework', 'rejected'].includes(goal.status) && (
            <button
              onClick={(e) => { e.stopPropagation(); onEdit(goal); }}
              className="p-1.5 rounded-lg text-[#6B7280] hover:text-white hover:bg-white/[0.06] transition-all"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          )}
          <button className="p-1.5 rounded-lg text-[#6B7280] hover:text-white hover:bg-white/[0.06] transition-all">
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
