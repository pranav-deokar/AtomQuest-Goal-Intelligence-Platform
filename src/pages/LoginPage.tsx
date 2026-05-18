import { useState, type FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { Target, Eye, EyeOff, Loader2, ChevronRight } from 'lucide-react';

const DEMO_CREDENTIALS = [
  { role: 'Admin / HR', email: 'admin@atomquest.com', password: 'Admin@123', color: 'from-amber-500/20 to-amber-500/5', dot: 'bg-amber-400' },
  { role: 'Manager (L1)', email: 'manager@atomquest.com', password: 'Manager@123', color: 'from-blue-500/20 to-blue-500/5', dot: 'bg-blue-400' },
  { role: 'Employee', email: 'employee@atomquest.com', password: 'Employee@123', color: 'from-emerald-500/20 to-emerald-500/5', dot: 'bg-emerald-400' },
];

export default function LoginPage() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const { error } = await signIn(email, password);
    if (error) {
      setError('Invalid credentials. Please try the demo accounts below.');
    }
    setLoading(false);
  };

  const fillCredentials = (cred: typeof DEMO_CREDENTIALS[0]) => {
    setEmail(cred.email);
    setPassword(cred.password);
    setError('');
  };

  return (
    <div className="min-h-screen bg-[#0A0A0B] flex">
      {/* Left panel */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#0F1117] to-[#0A0A0B]" />
        <div className="absolute inset-0" style={{
          backgroundImage: 'radial-gradient(circle at 20% 50%, rgba(59, 130, 246, 0.08) 0%, transparent 50%), radial-gradient(circle at 80% 20%, rgba(16, 185, 129, 0.05) 0%, transparent 40%)',
        }} />
        {/* Grid lines */}
        <div className="absolute inset-0 opacity-[0.03]" style={{
          backgroundImage: 'linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)',
          backgroundSize: '60px 60px',
        }} />

        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
              <Target className="w-5 h-5 text-white" />
            </div>
            <span className="text-white font-semibold text-lg tracking-tight">AtomQuest</span>
          </div>
          <p className="text-[#4B5563] text-sm font-medium tracking-widest uppercase ml-12">Goal Intelligence Platform</p>
        </div>

        <div className="relative z-10 space-y-8">
          <div>
            <h1 className="text-4xl font-bold text-white leading-tight mb-4">
              Align. Track.<br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-emerald-400">Achieve.</span>
            </h1>
            <p className="text-[#6B7280] text-base leading-relaxed max-w-sm">
              Enterprise goal management that connects individual performance to organizational outcomes — in real time.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {[
              { label: 'Goal Completion Rate', value: '94.2%', change: '+12%' },
              { label: 'Avg Check-in Time', value: '< 3 min', change: '-40%' },
              { label: 'Team Alignment Score', value: '87/100', change: '+9pts' },
              { label: 'Active Employees', value: '2,400+', change: 'Live' },
            ].map((stat) => (
              <div key={stat.label} className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-4">
                <p className="text-[#6B7280] text-xs mb-1">{stat.label}</p>
                <p className="text-white font-semibold text-lg">{stat.value}</p>
                <p className="text-emerald-400 text-xs font-medium mt-0.5">{stat.change}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10">
          <p className="text-[#374151] text-xs">© 2025 AtomQuest Hackathon 1.0 · Goal Intelligence Platform</p>
        </div>
      </div>

      {/* Right panel — Login */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-md">
          {/* Mobile logo */}
          <div className="flex lg:hidden items-center gap-3 mb-10">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center">
              <Target className="w-5 h-5 text-white" />
            </div>
            <span className="text-white font-semibold text-lg tracking-tight">AtomQuest</span>
          </div>

          <div className="mb-8">
            <h2 className="text-2xl font-bold text-white mb-1">Welcome back</h2>
            <p className="text-[#6B7280] text-sm">Sign in to your workspace</p>
          </div>

          {/* Demo credentials */}
          <div className="mb-6 space-y-2">
            <p className="text-[#4B5563] text-xs font-medium uppercase tracking-wider mb-3">Quick access — demo accounts</p>
            {DEMO_CREDENTIALS.map((cred) => (
              <button
                key={cred.role}
                onClick={() => fillCredentials(cred)}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-lg bg-gradient-to-r ${cred.color} border border-white/[0.06] hover:border-white/[0.12] transition-all group`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-2 h-2 rounded-full ${cred.dot}`} />
                  <div className="text-left">
                    <p className="text-white text-sm font-medium">{cred.role}</p>
                    <p className="text-[#6B7280] text-xs">{cred.email}</p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#4B5563] group-hover:text-white transition-colors" />
              </button>
            ))}
          </div>

          {/* Login form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[#9CA3AF] text-sm mb-1.5">Email address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="you@company.com"
                className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-4 py-2.5 text-white placeholder-[#4B5563] text-sm focus:outline-none focus:border-blue-500/50 focus:bg-white/[0.06] transition-all"
              />
            </div>
            <div>
              <label className="block text-[#9CA3AF] text-sm mb-1.5">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-4 py-2.5 pr-10 text-white placeholder-[#4B5563] text-sm focus:outline-none focus:border-blue-500/50 focus:bg-white/[0.06] transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#4B5563] hover:text-white transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-3">
                <p className="text-red-400 text-sm">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white font-medium py-2.5 rounded-lg transition-all duration-200 shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                'Sign In'
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
