import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import type { Profile } from '../../lib/database.types';
import { computeProgress, getStatusLabel, getCheckinPeriodLabel, formatDate } from '../../lib/utils';
import { useToast } from '../../components/ui/Toast';
import { FileText, Download, Table, Loader2, CheckCircle } from 'lucide-react';

export default function ReportsPage() {
  const toast = useToast();
  const [generating, setGenerating] = useState<string | null>(null);

  const exportCSV = (data: string[][], filename: string) => {
    const csv = data.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const generateGoalReport = async () => {
    setGenerating('goals');
    const { data: goals } = await supabase
      .from('goals')
      .select('*, employee:profiles!goals_employee_id_fkey(full_name, email, designation, department:departments(name)), manager:profiles!goals_manager_id_fkey(full_name), thrust_area:thrust_areas(name), checkins:goal_checkins(*)')
      .order('employee_id', { ascending: true });

    const rows: string[][] = [
      ['Employee Name', 'Employee Email', 'Department', 'Manager', 'Goal Title', 'Thrust Area', 'UoM', 'Target', 'Weightage', 'Status', 'Locked', 'Q1 Planned', 'Q1 Actual', 'Q1 Progress', 'Q2 Planned', 'Q2 Actual', 'Q2 Progress', 'Created Date', 'Updated Date'],
    ];

    for (const goal of goals ?? []) {
      const emp = goal.employee as Profile | null;
      const mgr = goal.manager as Profile | null;
      const checkins = goal.checkins ?? [];
      const q1 = (checkins as { period: string; planned_value: number | null; actual_value: number | null; completion_date: string | null }[]).find((c) => c.period === 'q1');
      const q2 = (checkins as { period: string; planned_value: number | null; actual_value: number | null; completion_date: string | null }[]).find((c) => c.period === 'q2');

      const q1p = q1 ? computeProgress(goal.uom, goal.target_value, q1.actual_value, goal.target_date, q1.completion_date) : 0;
      const q2p = q2 ? computeProgress(goal.uom, goal.target_value, q2.actual_value, goal.target_date, q2.completion_date) : 0;

      rows.push([
        emp?.full_name ?? '',
        emp?.email ?? '',
        (emp?.department as { name?: string } | undefined)?.name ?? '',
        mgr?.full_name ?? '',
        goal.title,
        goal.thrust_area?.name ?? '',
        goal.uom,
        goal.target_value?.toString() ?? goal.target_date ?? '',
        goal.weightage.toString(),
        getStatusLabel(goal.status),
        goal.is_locked ? 'Yes' : 'No',
        q1?.planned_value?.toString() ?? '',
        q1?.actual_value?.toString() ?? '',
        q1 ? `${q1p.toFixed(1)}%` : '',
        q2?.planned_value?.toString() ?? '',
        q2?.actual_value?.toString() ?? '',
        q2 ? `${q2p.toFixed(1)}%` : '',
        formatDate(goal.created_at),
        formatDate(goal.updated_at),
      ]);
    }

    exportCSV(rows, `goal_achievement_report_${new Date().toISOString().split('T')[0]}.csv`);
    toast('success', 'Goal Achievement Report downloaded');
    setGenerating(null);
  };

  const generateCheckinReport = async () => {
    setGenerating('checkins');
    const { data: checkins } = await supabase
      .from('goal_checkins')
      .select('*, goal:goals(title, uom, target_value, weightage), employee:profiles!goal_checkins_employee_id_fkey(full_name, email, department:departments(name))')
      .order('created_at', { ascending: false });

    const rows: string[][] = [
      ['Employee', 'Email', 'Department', 'Goal Title', 'Period', 'Planned', 'Actual', 'Progress %', 'Status', 'Submitted', 'Approved', 'Employee Notes'],
    ];

    for (const c of checkins ?? []) {
      const emp = c.employee as Profile | null;
      const goal = c.goal as { title: string; uom: string; target_value: number | null; weightage: number } | null;
      const p = computeProgress(goal?.uom as never ?? 'numeric_min', goal?.target_value ?? null, c.actual_value, null, c.completion_date);
      rows.push([
        emp?.full_name ?? '',
        emp?.email ?? '',
        (emp?.department as { name?: string } | undefined)?.name ?? '',
        goal?.title ?? '',
        getCheckinPeriodLabel(c.period),
        c.planned_value?.toString() ?? '',
        c.actual_value?.toString() ?? '',
        `${p.toFixed(1)}%`,
        c.progress_status,
        c.is_submitted ? 'Yes' : 'No',
        c.is_approved ? 'Yes' : 'No',
        c.employee_notes ?? '',
      ]);
    }

    exportCSV(rows, `checkin_report_${new Date().toISOString().split('T')[0]}.csv`);
    toast('success', 'Check-in Report downloaded');
    setGenerating(null);
  };

  const generateOrgReport = async () => {
    setGenerating('org');
    const { data: profiles } = await supabase
      .from('profiles')
      .select('*, manager:profiles!profiles_manager_id_fkey(full_name), department:departments(name)')
      .order('full_name', { ascending: true });

    const rows: string[][] = [
      ['Employee ID', 'Full Name', 'Email', 'Designation', 'Role', 'Department', 'Manager', 'Active', 'Created'],
    ];

    for (const p of profiles ?? []) {
      rows.push([
        p.employee_id ?? '',
        p.full_name,
        p.email,
        p.designation ?? '',
        p.role,
        (p.department as { name?: string } | undefined)?.name ?? '',
        (p.manager as { full_name?: string } | undefined)?.full_name ?? '',
        p.is_active ? 'Yes' : 'No',
        formatDate(p.created_at),
      ]);
    }

    exportCSV(rows, `org_hierarchy_report_${new Date().toISOString().split('T')[0]}.csv`);
    toast('success', 'Organization Report downloaded');
    setGenerating(null);
  };

  const reports = [
    {
      id: 'goals',
      title: 'Goal Achievement Report',
      description: 'Planned vs Actual achievement for all employees across Q1-Q4 check-ins. Includes status, weightage, and progress percentages.',
      format: 'CSV',
      action: generateGoalReport,
      icon: Table,
    },
    {
      id: 'checkins',
      title: 'Check-in Completion Report',
      description: 'All quarterly check-in submissions with planned, actual, computed progress, and manager approval status.',
      format: 'CSV',
      action: generateCheckinReport,
      icon: CheckCircle,
    },
    {
      id: 'org',
      title: 'Organization Hierarchy Report',
      description: 'Full employee directory with roles, departments, reporting lines, and account status.',
      format: 'CSV',
      action: generateOrgReport,
      icon: FileText,
    },
  ];

  return (
    <div className="p-6 max-w-[1400px] space-y-5">
      <div className="bg-blue-500/5 border border-blue-500/20 rounded-xl p-5">
        <div className="flex items-start gap-3">
          <Download className="w-5 h-5 text-blue-400 mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-white font-medium text-sm">Export Reports</p>
            <p className="text-[#6B7280] text-sm mt-0.5">All reports are exported as CSV files compatible with Excel, Google Sheets, and BI tools.</p>
          </div>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {reports.map((report) => {
          const Icon = report.icon;
          const isGenerating = generating === report.id;
          return (
            <div key={report.id} className="bg-[#141417] border border-white/[0.06] rounded-xl p-5 flex flex-col hover:border-white/[0.12] transition-all">
              <div className="flex items-start gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center flex-shrink-0">
                  <Icon className="w-5 h-5 text-blue-400" />
                </div>
                <div className="flex-1">
                  <p className="text-white font-medium text-sm">{report.title}</p>
                  <span className="text-[10px] px-1.5 py-0.5 bg-emerald-400/10 text-emerald-400 border border-emerald-400/20 rounded">{report.format}</span>
                </div>
              </div>
              <p className="text-[#6B7280] text-xs leading-relaxed flex-1 mb-4">{report.description}</p>
              <button
                onClick={report.action}
                disabled={!!generating}
                className="flex items-center justify-center gap-2 w-full py-2 bg-blue-600/20 hover:bg-blue-600/40 text-blue-400 text-sm font-medium rounded-lg transition-all border border-blue-600/30 disabled:opacity-50"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    Download {report.format}
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
