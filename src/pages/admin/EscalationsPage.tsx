import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { formatDateTime } from '../../lib/utils';
import { AlertTriangle, CheckCircle, Clock } from 'lucide-react';

export default function EscalationsPage() {
  const [logs, setLogs] = useState<{ id: string; reason: string; status: string; created_at: string; employee?: { full_name?: string }; manager?: { full_name?: string } }[]>([]);
  const [rules, setRules] = useState<{ id: string; name: string; trigger_type: string; trigger_days: number; is_active: boolean; escalate_to: string }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      supabase.from('escalation_logs').select('*, employee:profiles!escalation_logs_employee_id_fkey(full_name), manager:profiles!escalation_logs_manager_id_fkey(full_name)').order('created_at', { ascending: false }),
      supabase.from('escalation_rules').select('*').order('name', { ascending: true }),
    ]).then(([{ data: logsData }, { data: rulesData }]) => {
      setLogs(logsData ?? []);
      setRules(rulesData ?? []);
      setLoading(false);
    });
  }, []);

  const resolve = async (id: string) => {
    await supabase.from('escalation_logs').update({ status: 'resolved', resolved_at: new Date().toISOString() }).eq('id', id);
    setLogs((prev) => prev.map((l) => l.id === id ? { ...l, status: 'resolved' } : l));
  };

  return (
    <div className="p-6 max-w-[1400px] space-y-6">
      {/* Escalation rules */}
      <div className="bg-[#141417] border border-white/[0.06] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.06]">
          <p className="text-white font-medium text-sm">Configured Escalation Rules</p>
          <p className="text-[#4B5563] text-xs mt-0.5">Rules that automatically trigger escalation workflows</p>
        </div>
        <div className="divide-y divide-white/[0.04]">
          {rules.map((rule) => (
            <div key={rule.id} className="px-5 py-3 flex items-center justify-between hover:bg-white/[0.02]">
              <div className="flex items-center gap-3">
                <div className={`w-2 h-2 rounded-full ${rule.is_active ? 'bg-emerald-400' : 'bg-gray-500'}`} />
                <div>
                  <p className="text-white text-sm">{rule.name}</p>
                  <p className="text-[#4B5563] text-xs">Trigger after {rule.trigger_days} days · Escalate to {rule.escalate_to}</p>
                </div>
              </div>
              <span className={`text-xs px-2 py-0.5 rounded-full border ${rule.is_active ? 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20' : 'text-gray-400 bg-gray-400/10 border-gray-400/20'}`}>
                {rule.is_active ? 'Active' : 'Disabled'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Escalation logs */}
      <div className="bg-[#141417] border border-white/[0.06] rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
          <div>
            <p className="text-white font-medium text-sm">Escalation Log</p>
            <p className="text-[#4B5563] text-xs mt-0.5">{logs.filter((l) => l.status === 'open').length} open escalations</p>
          </div>
        </div>
        {loading ? (
          <div className="p-8 text-center text-[#4B5563] text-sm">Loading escalation logs...</div>
        ) : logs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <AlertTriangle className="w-10 h-10 text-[#374151] mb-3" />
            <p className="text-white font-medium mb-1">No escalations logged</p>
            <p className="text-[#4B5563] text-sm">All workflows are on track.</p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.04]">
            {logs.map((log) => (
              <div key={log.id} className="px-5 py-3 flex items-start justify-between hover:bg-white/[0.02]">
                <div className="flex items-start gap-3">
                  {log.status === 'open' ? (
                    <AlertTriangle className="w-4 h-4 text-amber-400 mt-0.5 flex-shrink-0" />
                  ) : (
                    <CheckCircle className="w-4 h-4 text-emerald-400 mt-0.5 flex-shrink-0" />
                  )}
                  <div>
                    <p className="text-white text-sm">{log.reason}</p>
                    <div className="flex items-center gap-3 mt-0.5 text-xs text-[#4B5563]">
                      {log.employee && <span>Employee: {log.employee.full_name}</span>}
                      {log.manager && <span>Manager: {log.manager.full_name}</span>}
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDateTime(log.created_at)}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className={`text-xs px-2 py-0.5 rounded-full border ${
                    log.status === 'open' ? 'text-amber-400 bg-amber-400/10 border-amber-400/20' : 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20'
                  }`}>
                    {log.status}
                  </span>
                  {log.status === 'open' && (
                    <button
                      onClick={() => resolve(log.id)}
                      className="px-2.5 py-1 text-xs bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 rounded-lg border border-emerald-500/20 transition-all"
                    >
                      Resolve
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
