import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import type { Profile } from '../../lib/database.types';
import { getRoleLabel, formatDate, getInitials } from '../../lib/utils';
import { useToast } from '../../components/ui/Toast';
import Modal from '../../components/ui/Modal';
import { Users, Search, Pencil, Building2, Shield } from 'lucide-react';

export default function OrganizationPage() {
  const toast = useToast();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [editProfile, setEditProfile] = useState<Profile | null>(null);
  const [editForm, setEditForm] = useState({ role: '', designation: '', is_active: true });
  const [submitting, setSubmitting] = useState(false);

  const fetchProfiles = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('profiles')
      .select('*, department:departments(*), manager:profiles!profiles_manager_id_fkey(full_name)')
      .order('full_name', { ascending: true });
    setProfiles(data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchProfiles(); }, [fetchProfiles]);

  const openEdit = (p: Profile) => {
    setEditProfile(p);
    setEditForm({ role: p.role, designation: p.designation ?? '', is_active: p.is_active });
  };

  const handleSave = async () => {
    if (!editProfile) return;
    setSubmitting(true);
    const { error } = await supabase.from('profiles').update({
      role: editForm.role as Profile['role'],
      designation: editForm.designation,
      is_active: editForm.is_active,
    }).eq('id', editProfile.id);
    if (error) { toast('error', 'Failed to update profile'); setSubmitting(false); return; }
    toast('success', 'Profile updated');
    setSubmitting(false);
    setEditProfile(null);
    fetchProfiles();
  };

  const filtered = profiles.filter((p) => {
    const matchSearch = !search || p.full_name.toLowerCase().includes(search.toLowerCase()) ||
      p.email.toLowerCase().includes(search.toLowerCase()) ||
      (p.designation ?? '').toLowerCase().includes(search.toLowerCase());
    const matchRole = roleFilter === 'all' || p.role === roleFilter;
    return matchSearch && matchRole;
  });

  const roleColors: Record<string, string> = {
    admin: 'text-amber-400 bg-amber-400/10 border-amber-400/20',
    manager: 'text-blue-400 bg-blue-400/10 border-blue-400/20',
    employee: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20',
  };

  return (
    <div className="p-6 max-w-[1400px] space-y-5">
      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total Users', value: profiles.length, icon: Users, color: 'text-blue-400', bg: 'bg-blue-400/10' },
          { label: 'Managers', value: profiles.filter((p) => p.role === 'manager').length, icon: Shield, color: 'text-blue-400', bg: 'bg-blue-400/10' },
          { label: 'Active Employees', value: profiles.filter((p) => p.role === 'employee' && p.is_active).length, icon: Building2, color: 'text-emerald-400', bg: 'bg-emerald-400/10' },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="bg-[#141417] border border-white/[0.06] rounded-xl p-4">
              <div className="flex items-center gap-3 mb-2">
                <div className={`w-9 h-9 rounded-lg ${stat.bg} flex items-center justify-center`}>
                  <Icon style={{ width: '18px', height: '18px' }} className={stat.color} />
                </div>
                <p className="text-[#6B7280] text-xs">{stat.label}</p>
              </div>
              <p className="text-white text-2xl font-bold">{stat.value}</p>
            </div>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4B5563]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search users..."
            className="w-full bg-[#141417] border border-white/[0.08] rounded-lg pl-9 pr-4 py-2 text-white placeholder-[#4B5563] text-sm focus:outline-none focus:border-blue-500/50"
          />
        </div>
        {['all', 'employee', 'manager', 'admin'].map((r) => (
          <button
            key={r}
            onClick={() => setRoleFilter(r)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all border capitalize ${
              roleFilter === r ? 'bg-blue-500/10 border-blue-500/30 text-blue-300' : 'bg-[#141417] border-white/[0.06] text-[#6B7280] hover:text-white'
            }`}
          >
            {r === 'all' ? 'All' : getRoleLabel(r as Profile['role'])}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-[#141417] border border-white/[0.06] rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-[#4B5563] text-sm">Loading organization...</div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="bg-white/[0.02] text-[#4B5563] text-xs">
                <th className="text-left px-5 py-3 font-medium">User</th>
                <th className="text-left px-3 py-3 font-medium">Role</th>
                <th className="text-left px-3 py-3 font-medium">Department</th>
                <th className="text-left px-3 py-3 font-medium">Manager</th>
                <th className="text-left px-3 py-3 font-medium">Status</th>
                <th className="text-left px-3 py-3 font-medium">Joined</th>
                <th className="text-right px-5 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-white/[0.02] transition-colors">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500/20 to-blue-500/5 border border-blue-500/20 flex items-center justify-center text-blue-400 text-xs font-bold flex-shrink-0">
                        {getInitials(p.full_name)}
                      </div>
                      <div>
                        <p className="text-white text-sm font-medium">{p.full_name}</p>
                        <p className="text-[#4B5563] text-xs">{p.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full border ${roleColors[p.role] ?? 'text-gray-400 bg-gray-400/10 border-gray-400/20'}`}>
                      {getRoleLabel(p.role)}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-[#9CA3AF] text-xs">{(p.department as { name?: string } | undefined)?.name ?? '—'}</td>
                  <td className="px-3 py-3 text-[#9CA3AF] text-xs">{(p.manager as { full_name?: string } | undefined)?.full_name ?? '—'}</td>
                  <td className="px-3 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full border ${p.is_active ? 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20' : 'text-red-400 bg-red-400/10 border-red-400/20'}`}>
                      {p.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-[#6B7280] text-xs">{formatDate(p.created_at)}</td>
                  <td className="px-5 py-3">
                    <button
                      onClick={() => openEdit(p)}
                      className="p-1.5 rounded-lg text-[#6B7280] hover:text-white hover:bg-white/[0.06] transition-all"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Edit profile modal */}
      <Modal
        open={!!editProfile}
        onClose={() => setEditProfile(null)}
        title="Edit User Profile"
        subtitle={editProfile?.full_name}
        size="sm"
        footer={
          <div className="flex justify-end gap-3">
            <button onClick={() => setEditProfile(null)} className="px-4 py-2 text-sm text-[#9CA3AF] hover:text-white">Cancel</button>
            <button onClick={handleSave} disabled={submitting} className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-all disabled:opacity-50">
              {submitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-[#9CA3AF] text-sm mb-1.5">Role</label>
            <select
              value={editForm.role}
              onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
              className="w-full bg-[#0D0D0F] border border-white/[0.08] rounded-lg px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500/50"
            >
              <option value="employee">Employee</option>
              <option value="manager">Manager (L1)</option>
              <option value="admin">Admin / HR</option>
            </select>
          </div>
          <div>
            <label className="block text-[#9CA3AF] text-sm mb-1.5">Designation</label>
            <input
              value={editForm.designation}
              onChange={(e) => setEditForm({ ...editForm, designation: e.target.value })}
              className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500/50"
            />
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setEditForm({ ...editForm, is_active: !editForm.is_active })}
              className={`w-10 h-5 rounded-full transition-all ${editForm.is_active ? 'bg-emerald-500' : 'bg-white/[0.1]'} relative`}
            >
              <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${editForm.is_active ? 'right-0.5' : 'left-0.5'}`} />
            </button>
            <span className="text-[#9CA3AF] text-sm">Active Account</span>
          </div>
        </div>
      </Modal>
    </div>
  );
}
