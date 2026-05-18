import type { UomType, GoalStatus, ProgressStatus, CheckinPeriod, UserRole } from './database.types';
import { supabase } from './supabase';

export function computeProgress(
  uom: UomType,
  targetValue: number | null,
  actualValue: number | null,
  targetDate?: string | null,
  completionDate?: string | null
): number {
  switch (uom) {
    case 'numeric_min':
      if (!targetValue || !actualValue) return 0;
      return Math.min(Math.round((actualValue / targetValue) * 100 * 100) / 100, 100);
    case 'numeric_max':
      if (!targetValue || !actualValue) return 0;
      return Math.min(Math.round((targetValue / actualValue) * 100 * 100) / 100, 100);
    case 'timeline':
      if (!targetDate || !completionDate) return 0;
      return new Date(completionDate) <= new Date(targetDate) ? 100 : 0;
    case 'zero_based':
      return actualValue === 0 ? 100 : 0;
    default:
      return 0;
  }
}

export function getStatusLabel(status: GoalStatus): string {
  const labels: Record<GoalStatus, string> = {
    draft: 'Draft',
    submitted: 'Submitted',
    under_review: 'Under Review',
    approved: 'Approved',
    rejected: 'Rejected',
    rework: 'Rework Required',
  };
  return labels[status] ?? status;
}

export function getStatusColor(status: GoalStatus): string {
  const colors: Record<GoalStatus, string> = {
    draft: 'text-gray-400 bg-gray-400/10 border-gray-400/20',
    submitted: 'text-blue-400 bg-blue-400/10 border-blue-400/20',
    under_review: 'text-amber-400 bg-amber-400/10 border-amber-400/20',
    approved: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20',
    rejected: 'text-red-400 bg-red-400/10 border-red-400/20',
    rework: 'text-orange-400 bg-orange-400/10 border-orange-400/20',
  };
  return colors[status] ?? 'text-gray-400 bg-gray-400/10';
}

export function getProgressStatusColor(status: ProgressStatus): string {
  const colors: Record<ProgressStatus, string> = {
    not_started: 'text-gray-400 bg-gray-400/10 border-gray-400/20',
    on_track: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20',
    at_risk: 'text-amber-400 bg-amber-400/10 border-amber-400/20',
    completed: 'text-blue-400 bg-blue-400/10 border-blue-400/20',
    missed: 'text-red-400 bg-red-400/10 border-red-400/20',
  };
  return colors[status] ?? 'text-gray-400 bg-gray-400/10';
}

export function getProgressStatusLabel(status: ProgressStatus): string {
  const labels: Record<ProgressStatus, string> = {
    not_started: 'Not Started',
    on_track: 'On Track',
    at_risk: 'At Risk',
    completed: 'Completed',
    missed: 'Missed',
  };
  return labels[status] ?? status;
}

export function getUomLabel(uom: UomType): string {
  const labels: Record<UomType, string> = {
    numeric_min: 'Numeric (Higher is Better)',
    numeric_max: 'Numeric (Lower is Better)',
    timeline: 'Timeline (Date-based)',
    zero_based: 'Zero-based (Zero = Success)',
  };
  return labels[uom] ?? uom;
}

export function getCheckinPeriodLabel(period: CheckinPeriod): string {
  const labels: Record<CheckinPeriod, string> = {
    q1: 'Q1 Check-in',
    q2: 'Q2 Check-in',
    q3: 'Q3 Check-in',
    q4_annual: 'Q4 / Annual',
  };
  return labels[period] ?? period;
}

export function getRoleLabel(role: UserRole): string {
  const labels: Record<UserRole, string> = {
    employee: 'Employee',
    manager: 'Manager (L1)',
    admin: 'Admin / HR',
  };
  return labels[role] ?? role;
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(dateStr);
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export function clsx(...classes: (string | undefined | null | false)[]): string {
  return classes.filter(Boolean).join(' ');
}

export async function createAuditLog(
  entityType: string,
  entityId: string,
  action: string,
  actorId: string,
  description: string,
  oldValues?: Record<string, unknown>,
  newValues?: Record<string, unknown>
) {
  await supabase.from('audit_logs').insert({
    entity_type: entityType,
    entity_id: entityId,
    action,
    actor_id: actorId,
    description,
    old_values: oldValues ?? null,
    new_values: newValues ?? null,
  });
}

export async function createNotification(
  userId: string,
  title: string,
  message: string,
  type: string = 'info',
  link?: string
) {
  await supabase.from('notifications').insert({
    user_id: userId,
    title,
    message,
    type,
    link: link ?? null,
  });
}
