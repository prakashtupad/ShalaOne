import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Lock,
  Mail,
  ArrowRight,
  Home,
  Building2,
  Layers,
  Eye,
  EyeOff,
  AlertCircle,
  Sparkles,
  Globe,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { applyTenantTheme } from '../../context/TenantContext';

const PLATFORM_HIGHLIGHTS = [
  {
    title: '1-Click School Onboarding',
    desc: 'Provision new schools with cloned bilingual website templates and isolated ERPs.',
    icon: Building2,
  },
  {
    title: 'Strict Row-Level Tenant Guard',
    desc: 'JWT-enforced schoolId isolation guarantees zero cross-school data leakage.',
    icon: ShieldCheck,
  },
  {
    title: 'Multi-School Directory & Status',
    desc: 'Monitor active students, staff, enquiries, and activate or suspend tenants.',
    icon: Globe,
  },
];

export default function SuperAdminLogin() {
  const navigate = useNavigate();
  const { login, user, isAuthenticated } = useAuth();
  const [email, setEmail] = useState('prakashtuppad@gmail.com');
  const [password, setPassword] = useState('prakash');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    applyTenantTheme({ primaryColor: '#1A365D', accentColor: '#D97706' });
    document.title = 'Super Admin Login | ShalaOne (ಶಾಲಾ ಒನ್)';
    if (isAuthenticated && user?.role === 'super_admin') {
      navigate('/super-admin', { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const loggedInUser = await login(email, password);
      if (loggedInUser?.role !== 'super_admin') {
        setError('This login is restricted to ShalaOne Platform Super Admins.');
        setSubmitting(false);
        return;
      }
      navigate('/super-admin', { replace: true });
    } catch (err) {
      setError(err.message || 'Invalid Super Admin credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0B1B33] via-[#13294B] to-[#1A365D] flex flex-col justify-between pt-[calc(1.25rem+env(safe-area-inset-top))] pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:py-8 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Ambient Decorative Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 -left-32 w-96 h-96 rounded-full bg-[#D97706]/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 -right-28 w-[28rem] h-[28rem] rounded-full bg-sky-400/10 blur-3xl"
      />

      {/* Top Navigation */}
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between gap-3 relative z-10 mb-5">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-amber-300 hover:text-amber-200 transition-colors"
        >
          <Home className="w-4 h-4" />
          <span>← Back to ShalaOne Directory</span>
        </Link>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[10.5px] font-semibold text-slate-200">
          <Sparkles className="w-3 h-3 text-amber-400" />
          Platform Control
        </span>
      </div>

      {/* Main Content */}
      <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10 my-auto">
        {/* Left Identity & Highlights */}
        <div className="lg:col-span-6 text-white space-y-6">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border-2 border-[#D97706] shadow-lg bg-white overflow-hidden flex-shrink-0">
              <img
                src="/images/shalaone-logo.jpg"
                alt="ShalaOne Logo"
                className="w-full h-full object-cover scale-[1.32]"
              />
            </div>
            <div>
              <p className="text-[10.5px] sm:text-xs font-bold uppercase tracking-wider text-amber-400">
                SHALAONE SAAS PLATFORM
              </p>
              <h1 className="font-serif text-xl sm:text-2xl font-bold leading-snug">
                ShalaOne <span className="text-amber-300">(ಶಾಲಾ ಒನ್)</span>
              </h1>
              <p className="text-xs sm:text-sm text-slate-300">
                One App for the Entire School • Super Admin Console
              </p>
            </div>
          </div>

          {/* Desktop Highlights */}
          <div className="hidden lg:grid grid-cols-1 gap-3.5 pt-2">
            {PLATFORM_HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="p-4 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm flex items-start gap-3.5"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#D97706]/20 border border-[#D97706]/30 text-amber-300 flex items-center justify-center flex-shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">{item.title}</h3>
                    <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Login Card (Matches PortalLogin Style) */}
        <div className="lg:col-span-6">
          <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 p-5 sm:p-8 text-slate-800">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-50 border border-amber-200 text-[#B45309] text-[10px] font-extrabold uppercase tracking-wider mb-3">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Authorized Super Admin Sign-In</span>
            </div>

            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#1A365D]">
              Platform Authentication
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 mb-5">
              Sign in to onboard schools, clone templates, and manage tenant portals.
            </p>

            {error && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Super Admin Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#1A365D]"
                    placeholder="prakashtuppad@gmail.com"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#1A365D]"
                    placeholder="Enter Super Admin password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-[#1A365D] hover:bg-[#0F2342] disabled:opacity-60 text-white font-semibold text-sm shadow-md inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>
                  {submitting ? 'Signing In...' : 'Sign In to Super Admin Console'}
                </span>
                <ArrowRight className="w-4 h-4 text-[#F59E0B]" />
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                Demo Credentials Pre-Filled
              </span>
              <span className="font-semibold text-[#1A365D]">
                ShalaOne SaaS Control
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="max-w-5xl w-full mx-auto text-center text-[11px] text-slate-400 relative z-10 mt-6">
        © {new Date().getFullYear()} ShalaOne (ಶಾಲಾ ಒನ್) • Multi-Tenant School Operating System
      </footer>

      {/* Mobile PWA 4-Tab Bottom Navigation Bar */}
      <nav
        aria-label="ShalaOne Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(15,23,42,0.06)]"
      >
        <div className="grid grid-cols-4 h-16 text-[10.5px] font-semibold">
          <Link
            to="/"
            className="flex flex-col items-center justify-center gap-1 text-slate-500 hover:text-[#1A365D]"
          >
            <Home className="w-5 h-5" />
            <span>Home</span>
            <span className="w-1.5 h-1.5 rounded-full bg-transparent" />
          </Link>
          <Link
            to="/#directory"
            className="flex flex-col items-center justify-center gap-1 text-slate-500 hover:text-[#1A365D]"
          >
            <Building2 className="w-5 h-5" />
            <span>Schools</span>
            <span className="w-1.5 h-1.5 rounded-full bg-transparent" />
          </Link>
          <Link
            to="/#modules"
            className="flex flex-col items-center justify-center gap-1 text-slate-500 hover:text-[#1A365D]"
          >
            <Layers className="w-5 h-5" />
            <span>Features</span>
            <span className="w-1.5 h-1.5 rounded-full bg-transparent" />
          </Link>
          <div className="flex flex-col items-center justify-center gap-1 text-[#1A365D] font-bold">
            <ShieldCheck className="w-5 h-5 text-[#D97706]" />
            <span>Super Admin</span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#D97706]" />
          </div>
        </div>
      </nav>
    </div>
  );
}
