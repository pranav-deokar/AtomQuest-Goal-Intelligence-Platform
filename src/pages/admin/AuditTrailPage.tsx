import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import type { AuditLog, Profile } from '../../lib/database.types';
import { formatDateTime } from '../../lib/utils';
import { Shield, Search, ChevronDown, ChevronUp } from 'lucide-react';

export default function AuditTrailPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 50;

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('audit_logs')
      .select('*, actor:profiles!audit_logs_actor_id_fkey(full_name, email, role)')
      .order('created_at', { ascending: false })
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
    setLogs(data ?? []);
    setLoading(false);
  }, [page]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);

  const actionColors: Record<string, string> = {
    created: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20',
    updated: 'text-blue-400 bg-blue-400/10 border-blue-400/20',
    approved: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20',
    rejected: 'text-red-400 bg-red-400/10 border-red-400/20',
    locked: 'text-amber-400 bg-amber-400/10 border-amber-400/20',
    unlocked: 'text-orange-400 bg-orange-400/10 border-orange-400/20',
    submitted: 'text-blue-400 bg-blue-400/10 border-blue-400/20',
    returned: 'text-amber-400 bg-amber-400/10 border-amber-400/20',
    checkin_submitted: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20',
    checkin_approved: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20',
    deleted: 'text-red-400 bg-red-400/10 border-red-400/20',
  };

  const uniqueActions = Array.from(new Set(logs.map((l) => l.action)));

  const filtered = logs.filter((l) => {
    const actor = l.actor as Profile | undefined;
    const matchSearch = !search ||
      l.description.toLowerCase().includes(search.toLowerCase()) ||
      actor?.full_name.toLowerCase().includes(search.toLowerCase());
    const matchAction = actionFilter === 'all' || l.action === actionFilter;
    return matchSearch && matchAction;
  });

  return (
    <div className="p-6 max-w-[1400px] space-y-5">
      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4B5563]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search logs..."
            className="w-full bg-[#141417] border border-white/[0.08] rounded-lg pl-9 pr-4 py-2 text-white placeholder-[#4B5563] text-sm focus:outline-none focus:border-blue-500/50"
          />
        </div>
        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="bg-[#141417] border border-white/[0.08] rounded-lg px-3 py-2 text-[#9CA3AF] text-sm focus:outline-none focus:border-blue-500/50"
        >
          <option value="all">All Actions</option>
          {uniqueActions.map((a) => (
            <option key={a} value={a}>{a}</option>
          ))}
        </select>
        <span className="text-[#4B5563] text-xs">{filtered.length} entries</span>
      </div>

      {/* Table */}
      <div className="bg-[#141417] border border-white/[0.06] rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-[#4B5563] text-sm">Loading audit trail...</div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Shield className="w-10 h-10 text-[#374151] mb-3" />
            <p className="text-white font-medium mb-1">No audit logs found</p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.04]">
            {filtered.map((log) => {
              const actor = log.actor as Profile | undefined;
              const isExpanded = expanded === log.id;
              const hasDetails = log.old_values || log.new_values;

              return (
                <div key={log.id} className="hover:bg-white/[0.02] transition-colors">
                  <div
                    className={`flex items-start gap-4 px-5 py-3 ${hasDetails ? 'cursor-pointer' : ''}`}
                    onClick={() => hasDetails && setExpanded(isExpanded ? null : log.id)}
                  >
                    <div className="flex-shrink-0 mt-0.5">
                      <span className={`text-[10px] px-1.5 py-0.5 rounded border font-medium capitalize ${actionColors[log.action] ?? 'text-gray-400 bg-gray-400/10 border-gray-400/20'}`}>
                        {log.action.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-white text-sm">{log.description}</p>
                      <div className="flex items-center gap-3 mt-0.5 text-xs text-[#4B5563]">
                        <span className="font-mono text-[#374151]">{log.entity_type}</span>
                        {actor && <span>{actor.full_name}</span>}
                        {actor && <span className="capitalize opacity-60">{actor.role}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="text-[#4B5563] text-xs">{formatDateTime(log.created_at)}</span>
                      {hasDetails && (
                        isExpanded ? <ChevronUp className="w-3.5 h-3.5 text-[#4B5563]" /> : <ChevronDown className="w-3.5 h-3.5 text-[#4B5563]" />
                      )}
                    </div>
                  </div>
                  {isExpanded && hasDetails && (
                    <div className="px-5 pb-3">
                      <div className="bg-[#0D0D0F] rounded-lg p-4 border border-white/[0.06] font-mono text-xs text-[#9CA3AF] overflow-x-auto">
                        {log.old_values && (
                          <div className="mb-3">
                            <span className="text-red-400 font-semibold">Before: </span>
                            <pre className="inline whitespace-pre-wrap">{JSON.stringify(log.old_values, null, 2)}</pre>
                          </div>
                        )}
                        {log.new_values && (
                          <div>
                            <span className="text-emerald-400 font-semibold">After: </span>
                            <pre className="inline whitespace-pre-wrap">{JSON.stringify(log.new_values, null, 2)}</pre>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => setPage(Math.max(0, page - 1))}
          disabled={page === 0}
          className="px-4 py-2 text-sm text-[#6B7280] hover:text-white bg-[#141417] border border-white/[0.06] rounded-lg transition-all disabled:opacity-50"
        >
          Previous
        </button>
        <span className="text-[#4B5563] text-xs">Page {page + 1}</span>
        <button
          onClick={() => setPage(page + 1)}
          disabled={logs.length < PAGE_SIZE}
          className="px-4 py-2 text-sm text-[#6B7280] hover:text-white bg-[#141417] border border-white/[0.06] rounded-lg transition-all disabled:opacity-50"
        >
          Next
        </button>
      </div>
    </div>
  );
}
