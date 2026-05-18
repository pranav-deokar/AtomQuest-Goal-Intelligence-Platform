import { useState, useEffect, useCallback, useRef } from 'react';
import { Search, ArrowRight, Keyboard } from 'lucide-react';

interface CommandItem {
  id: string;
  label: string;
  category: string;
  shortcut?: string;
  action: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (view: string) => void;
  role: string;
}

export default function CommandPalette({ open, onClose, onNavigate, role }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const commands: CommandItem[] = [
    { id: 'dashboard', label: 'Go to Dashboard', category: 'Navigation', action: () => onNavigate('dashboard') },
    { id: 'goals', label: 'My Goals', category: 'Navigation', action: () => onNavigate('goals') },
    { id: 'checkins', label: 'Quarterly Check-ins', category: 'Navigation', action: () => onNavigate('checkins') },
    { id: 'progress', label: 'My Progress', category: 'Navigation', action: () => onNavigate('progress') },
    { id: 'notifications', label: 'Notifications', category: 'Navigation', action: () => onNavigate('notifications') },
    ...(role === 'manager' ? [
      { id: 'approvals', label: 'Pending Approvals', category: 'Manager', action: () => onNavigate('approvals') },
      { id: 'team-goals', label: 'Team Goals', category: 'Manager', action: () => onNavigate('team-goals') },
      { id: 'team-analytics', label: 'Team Analytics', category: 'Manager', action: () => onNavigate('team-analytics') },
    ] : []),
    ...(role === 'admin' ? [
      { id: 'all-goals', label: 'All Goals', category: 'Admin', action: () => onNavigate('all-goals') },
      { id: 'organization', label: 'Organization', category: 'Admin', action: () => onNavigate('organization') },
      { id: 'shared-goals', label: 'Shared Goals', category: 'Admin', action: () => onNavigate('shared-goals') },
      { id: 'analytics', label: 'Analytics', category: 'Admin', action: () => onNavigate('analytics') },
      { id: 'intelligence', label: 'AI Intelligence', category: 'Admin', action: () => onNavigate('intelligence') },
      { id: 'command-center', label: 'Command Center', category: 'Admin', action: () => onNavigate('command-center') },
      { id: 'reports', label: 'Reports & Export', category: 'Admin', action: () => onNavigate('reports') },
      { id: 'escalations', label: 'Escalations', category: 'Admin', action: () => onNavigate('escalations') },
      { id: 'audit', label: 'Audit Trail', category: 'Admin', action: () => onNavigate('audit') },
      { id: 'settings', label: 'Settings', category: 'Admin', action: () => onNavigate('settings') },
    ] : []),
  ];

  const filtered = query
    ? commands.filter((c) => c.label.toLowerCase().includes(query.toLowerCase()) || c.category.toLowerCase().includes(query.toLowerCase()))
    : commands;

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  const executeSelected = useCallback(() => {
    if (filtered[selectedIndex]) {
      filtered[selectedIndex].action();
      onClose();
    }
  }, [filtered, selectedIndex, onClose]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); setSelectedIndex((i) => Math.min(i + 1, filtered.length - 1)); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setSelectedIndex((i) => Math.max(i - 1, 0)); }
      else if (e.key === 'Enter') { e.preventDefault(); executeSelected(); }
      else if (e.key === 'Escape') { onClose(); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, filtered.length, executeSelected, onClose]);

  if (!open) return null;

  const categories = Array.from(new Set(filtered.map((c) => c.category)));

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[15vh]">
      <div className="absolute inset-0 cmd-overlay" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-[#111114] border border-white/[0.08] rounded-2xl shadow-2xl overflow-hidden animate-modalIn depth-3">
        {/* Search input */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-white/[0.06]">
          <Search className="w-4 h-4 text-[#4B5563] flex-shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => { setQuery(e.target.value); setSelectedIndex(0); }}
            placeholder="Type a command or search..."
            className="flex-1 bg-transparent text-white placeholder-[#4B5563] text-sm focus:outline-none"
          />
          <kbd className="text-[10px] text-[#4B5563] bg-white/[0.06] border border-white/[0.08] rounded px-1.5 py-0.5">ESC</kbd>
        </div>

        {/* Results */}
        <div className="max-h-72 overflow-y-auto py-2">
          {filtered.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <p className="text-[#4B5563] text-sm">No commands found</p>
            </div>
          ) : (
            categories.map((cat) => (
              <div key={cat}>
                <p className="px-5 py-1.5 text-[10px] text-[#4B5563] uppercase tracking-widest font-semibold">{cat}</p>
                {filtered.filter((c) => c.category === cat).map((cmd) => {
                  const idx = filtered.indexOf(cmd);
                  return (
                    <button
                      key={cmd.id}
                      onClick={() => { cmd.action(); onClose(); }}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      className={`w-full flex items-center justify-between px-5 py-2.5 text-left transition-colors ${
                        idx === selectedIndex ? 'bg-blue-500/10 text-white' : 'text-[#9CA3AF] hover:bg-white/[0.03]'
                      }`}
                    >
                      <span className="text-sm">{cmd.label}</span>
                      {idx === selectedIndex && <ArrowRight className="w-3.5 h-3.5 text-blue-400" />}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center gap-4 px-5 py-3 border-t border-white/[0.06] text-[10px] text-[#4B5563]">
          <span className="flex items-center gap-1"><Keyboard className="w-3 h-3" /> ↑↓ Navigate</span>
          <span>↵ Select</span>
          <span>ESC Close</span>
        </div>
      </div>
    </div>
  );
}
