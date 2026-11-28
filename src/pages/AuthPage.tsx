import React, {useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import {ArrowLeft, Database, Lock, Mail, ShieldCheck, User, Wind} from 'lucide-react';
import {useApp} from '@/src/context/AppContext';
import {supabaseUrlError} from '@/src/lib/supabase';

export const AuthPage: React.FC = () => {
  const {supabaseEnabled, startGuestMode, signInWithSupabase, signUpWithSupabase, profile} =
    useApp();
  const navigate = useNavigate();

  const [tab, setTab] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleGuest = () => {
    startGuestMode();
    navigate(profile.onboardingCompleted ? '/dashboard' : '/onboarding');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (!email.trim() || password.length < 6) {
      setError('Enter a valid email and a password of at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (tab === 'login') {
        const err = await signInWithSupabase(email.trim(), password);
        if (err) {
          setError(err);
        } else {
          navigate(profile.onboardingCompleted ? '/dashboard' : '/onboarding');
        }
      } else {
        const err = await signUpWithSupabase(email.trim(), password, displayName);
        if (err) {
          setError(err);
        } else {
          setInfo(
            supabaseEnabled
              ? 'Account created. If email confirmation is enabled, check your inbox or continue to onboarding.'
              : 'Account created and password securely stored in the app database.',
          );
          navigate('/onboarding');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6FAF8] flex flex-col justify-center px-4 py-10">
      <div className="w-full max-w-md mx-auto">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to home</span>
        </Link>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0F5E4D] text-white flex items-center justify-center">
              <Wind className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-slate-900">BreatheBetter</h1>
              <p className="text-xs text-slate-500">Sign in or continue locally as guest</p>
            </div>
          </div>

          {supabaseUrlError ? (
            <div className="mt-5 rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900 flex gap-2.5">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <div>
                <p className="font-semibold">{supabaseUrlError}</p>
                <p className="mt-1 text-amber-800 leading-relaxed">
                  Using the built-in encrypted SQLite app database instead. Passwords are salted
                  and hashed with scrypt on the server.
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-5 rounded-xl bg-teal-50/70 border border-teal-200 p-3.5 text-xs text-teal-950 flex gap-2.5">
              <Database className="w-4 h-4 shrink-0 mt-0.5 text-[#0F5E4D]" />
              <div>
                <p className="font-semibold">
                  {supabaseEnabled
                    ? 'Connected to Supabase Auth & PostgreSQL'
                    : 'Built-in App Database Active'}
                </p>
                <p className="mt-1 text-teal-900/80 leading-relaxed">
                  {supabaseEnabled
                    ? 'Credentials and profiles are synced securely to your Supabase project.'
                    : 'Accounts and preferences are stored in the server SQLite database with salted scrypt password hashing.'}
                </p>
              </div>
            </div>
          )}

          {/* Segmented Mode Tabs */}
          <div className="mt-5 grid grid-cols-2 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError(null);
              }}
              className={`min-h-[40px] rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                tab === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('signup');
                setError(null);
              }}
              className={`min-h-[40px] rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                tab === 'signup' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Create account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {tab === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Display name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="First name or family name"
                    className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                />
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-800"
              >
                {error}
              </div>
            )}

            {info && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800">
                {info}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[44px] rounded-xl bg-[#0F5E4D] text-white text-sm font-semibold hover:bg-[#0B4A3D] transition-colors disabled:opacity-50 cursor-pointer"
            >
              {submitting
                ? 'Please wait…'
                : tab === 'login'
                  ? 'Sign in with email'
                  : 'Create account'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100">
            <button
              type="button"
              onClick={handleGuest}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 text-slate-800 text-sm font-semibold hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Continue in Guest Mode (Local Storage)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
