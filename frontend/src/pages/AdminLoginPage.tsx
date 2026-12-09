import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, KeyRound, Loader2, ShieldCheck, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function AdminLoginPage() {
  const navigate = useNavigate();
  const { loginAdmin } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await loginAdmin(email, password);
      navigate('/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Administrator authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const fillSeedAdmin = () => {
    setEmail('admin@queuewise.app');
    setPassword('Admin@QueueWise2026');
    setError('');
  };

  return (
    <div className="bg-light-grid flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12 sm:px-6">
      <div className="grid w-full max-w-5xl items-center gap-8 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-800">
            <ShieldCheck className="h-3.5 w-3.5" />
            Operations & Administrator Gateway
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
            QueueWise Operations Command Login
          </h1>
          <p className="mt-3 text-base font-medium leading-relaxed text-slate-700">
            Authorized portal for administrators and desk staff to call next tickets, manage live
            service counters, configure slots, inspect throughput analytics, and manage teams.
          </p>

          <div className="mt-6 rounded-2xl border border-indigo-200/90 bg-white/90 p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                  Initial Seeded Admin Account
                </p>
                <p className="mt-0.5 font-mono text-xs font-semibold text-slate-700">
                  admin@queuewise.app / Admin@QueueWise2026
                </p>
              </div>
              <button
                type="button"
                onClick={fillSeedAdmin}
                className="rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-slate-800"
              >
                Fill Admin Credentials
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="glass-panel-strong relative overflow-hidden rounded-3xl p-6 sm:p-8">
              <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-slate-900 via-indigo-700 to-blue-600" />

              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-sm">
                  <KeyRound className="h-5 w-5 text-sky-300" />
                </div>
                <div>
                  <h2 className="text-xl font-extrabold text-slate-950">Admin & Staff Sign In</h2>
                  <p className="text-xs font-semibold text-slate-600">
                    Role-verified access required (admin / staff)
                  </p>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                {error && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                    {error}
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-700">
                    Admin / Staff Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@queuewise.app"
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-700">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter admin password"
                      className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 pr-11 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                    />
                    <button
                      type="button"
                      aria-label="Toggle password visibility"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Unlock Operations Console
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-4 text-xs font-semibold text-slate-600">
                <span>Looking for Customer Portal?</span>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1 font-bold text-blue-700 hover:text-blue-900"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  Standard User Login →
                </Link>
              </div>
            </div>
        </div>
      </div>
    </div>
  );
}
