import { X, Pencil, Lock, Share2, Clock, CheckCircle, AlertCircle, TrendingUp, MessageSquare } from 'lucide-react';
import type { Goal } from '../../lib/database.types';
import { getStatusLabel, getStatusColor, getUomLabel, formatDate, computeProgress } from '../../lib/utils';
import { Badge } from '../ui/Badge';
import ProgressBar from '../ui/ProgressBar';
import { useAuth } from '../../context/AuthContext';

interface GoalDetailPanelProps {
  goal: Goal;
  open: boolean;
  onClose: () => void;
  onEdit?: (goal: Goal) => void;
  onRefresh?: () => void;
}

export default function GoalDetailPanel({ goal, open, onClose, onEdit }: GoalDetailPanelProps) {
  const { profile } = useAuth();

  if (!open) return null;

  const latestCheckin = goal.checkins?.[0];
  const progress = latestCheckin
    ? computeProgress(goal.uom, goal.target_value, latestCheckin.actual_value, goal.target_date, latestCheckin.completion_date)
    : 0;

  const canEdit = !goal.is_locked && ['draft', 'rework', 'rejected'].includes(goal.status) && profile?.id === goal.employee_id;

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-lg bg-[#0D0D0F] border-l border-white/[0.08] shadow-2xl flex flex-col animate-slideInRight">
        {/* Header */}
        <div className="flex items-start justify-between px-6 py-5 border-b border-white/[0.06] flex-shrink-0">
          <div className="flex-1 min-w-0 pr-4">
            <div className="flex items-center gap-2 flex-wrap mb-2">
              <Badge className={getStatusColor(goal.status)}>{getStatusLabel(goal.status)}</Badge>
              {goal.is_locked && (
                <Badge className="text-amber-400 bg-amber-400/10 border-amber-400/20">
                  <Lock className="w-2.5 h-2.5" /> Locked
                </Badge>
              )}
              {goal.is_shared && (
                <Badge className="text-blue-400 bg-blue-400/10 border-blue-400/20">
                  <Share2 className="w-2.5 h-2.5" /> Shared
                </Badge>
              )}
            </div>
            <h2 className="text-white font-semibold text-base leading-snug">{goal.title}</h2>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {canEdit && onEdit && (
              <button
                onClick={() => onEdit(goal)}
                className="p-2 rounded-lg text-[#6B7280] hover:text-white hover:bg-white/[0.06] transition-all"
              >
                <Pencil className="w-4 h-4" />
              </button>
            )}
            <button onClick={onClose} className="p-2 rounded-lg text-[#6B7280] hover:text-white hover:bg-white/[0.06] transition-all">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Progress */}
          {goal.status === 'approved' && (
            <div className="bg-white/[0.03] rounded-xl p-4 border border-white/[0.06]">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-blue-400" />
                  <span className="text-white text-sm font-medium">Current Progress</span>
                </div>
                <span className="text-white font-bold text-lg">{progress.toFixed(1)}%</span>
              </div>
              <ProgressBar value={progress} size="md" />
              {latestCheckin && (
                <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <p className="text-[#4B5563]">Planned</p>
                    <p className="text-white font-medium mt-0.5">{latestCheckin.planned_value ?? '—'}</p>
                  </div>
                  <div>
                    <p className="text-[#4B5563]">Actual</p>
                    <p className="text-white font-medium mt-0.5">{latestCheckin.actual_value ?? '—'}</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Rejection reason */}
          {goal.status === 'rejected' && goal.rejection_reason && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <AlertCircle className="w-4 h-4 text-red-400" />
                <p className="text-red-300 text-sm font-medium">Rejection Reason</p>
              </div>
              <p className="text-red-200/70 text-sm">{goal.rejection_reason}</p>
            </div>
          )}

          {/* Rework notes */}
          {goal.status === 'rework' && goal.manager_notes && (
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <AlertCircle className="w-4 h-4 text-amber-400" />
                <p className="text-amber-300 text-sm font-medium">Manager Feedback</p>
              </div>
              <p className="text-amber-200/70 text-sm">{goal.manager_notes}</p>
            </div>
          )}

          {/* Goal details */}
          <div className="space-y-4">
            <div>
              <p className="text-[#4B5563] text-xs uppercase tracking-wider mb-2">Description</p>
              <p className="text-[#9CA3AF] text-sm leading-relaxed">{goal.description || 'No description provided.'}</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white/[0.03] rounded-lg p-3 border border-white/[0.04]">
                <p className="text-[#4B5563] text-xs mb-1">Thrust Area</p>
                <p className="text-white text-sm font-medium">{goal.thrust_area?.name ?? '—'}</p>
              </div>
              <div className="bg-white/[0.03] rounded-lg p-3 border border-white/[0.04]">
                <p className="text-[#4B5563] text-xs mb-1">Weightage</p>
                <p className="text-white text-sm font-medium">{goal.weightage}%</p>
              </div>
              <div className="bg-white/[0.03] rounded-lg p-3 border border-white/[0.04]">
                <p className="text-[#4B5563] text-xs mb-1">Unit of Measurement</p>
                <p className="text-white text-sm font-medium">{getUomLabel(goal.uom).split(' (')[0]}</p>
              </div>
              <div className="bg-white/[0.03] rounded-lg p-3 border border-white/[0.04]">
                <p className="text-[#4B5563] text-xs mb-1">Target</p>
                <p className="text-white text-sm font-medium">
                  {goal.uom === 'timeline' ? formatDate(goal.target_date) :
                   goal.uom === 'zero_based' ? 'Zero incidents' :
                   goal.target_value?.toLocaleString() ?? '—'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs text-[#6B7280]">
              <div className="flex items-center gap-2">
                <Clock className="w-3.5 h-3.5" />
                <span>Created: {formatDate(goal.created_at)}</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-3.5 h-3.5" />
                <span>Updated: {formatDate(goal.updated_at)}</span>
              </div>
            </div>
          </div>

          {/* Check-in history */}
          {goal.checkins && goal.checkins.length > 0 && (
            <div>
              <p className="text-[#4B5563] text-xs uppercase tracking-wider mb-3">Check-in History</p>
              <div className="space-y-3">
                {goal.checkins.map((c) => (
                  <div key={c.id} className="bg-white/[0.03] rounded-lg p-4 border border-white/[0.04]">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-blue-400 text-xs font-medium uppercase">{c.period.replace('_', ' ')}</span>
                      <span className="text-white font-bold text-sm">{c.computed_progress ?? 0}%</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div><p className="text-[#4B5563]">Planned</p><p className="text-white">{c.planned_value ?? '—'}</p></div>
                      <div><p className="text-[#4B5563]">Actual</p><p className="text-white">{c.actual_value ?? '—'}</p></div>
                    </div>
                    {c.employee_notes && (
                      <p className="text-[#6B7280] text-xs mt-2 leading-relaxed">{c.employee_notes}</p>
                    )}
                    {c.comments && c.comments.length > 0 && (
                      <div className="mt-3 space-y-2">
                        {c.comments.map((comment) => (
                          <div key={comment.id} className="flex items-start gap-2">
                            <MessageSquare className="w-3 h-3 text-[#4B5563] mt-0.5 flex-shrink-0" />
                            <div>
                              <p className="text-[10px] text-[#4B5563]">{comment.author?.full_name}</p>
                              <p className="text-xs text-[#9CA3AF]">{comment.comment}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
