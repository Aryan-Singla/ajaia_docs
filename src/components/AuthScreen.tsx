import { useState, type FormEvent } from 'react';
import { ArrowRight, FileText, Lock, ShieldCheck, Upload } from 'lucide-react';
import type { UserSummary } from '../../shared/types';
import { api, ApiError } from '../api/client';
import { getInitials } from '../utils/format';

interface AuthScreenProps {
  demoAccounts: UserSummary[];
  onAuthenticated: (user: UserSummary) => void;
}

export function AuthScreen({ demoAccounts, onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const { user } = await api.auth.login(email.trim(), password);
        onAuthenticated(user);
      } else {
        const { user } = await api.auth.register(name.trim(), email.trim(), password);
        onAuthenticated(user);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoClick(demoEmail: string) {
    setError(null);
    setLoading(true);
    try {
      const { user } = await api.auth.demoSwitch(demoEmail);
      onAuthenticated(user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to switch demo account.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col">
      <header className="px-6 py-4 flex items-center justify-between max-w-6xl w-full mx-auto">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-sm">
            <FileText className="w-4.5 h-4.5" />
          </div>
          <span className="text-lg font-semibold tracking-tight text-gray-900">
            Ajaia <span className="text-blue-600">Docs</span>
          </span>
        </div>
        <span className="text-xs font-medium text-gray-500 bg-white border border-gray-200 px-3 py-1 rounded-full">
          Internal Productivity Suite
        </span>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-10">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left: Product intro + One-click demo accounts */}
          <div className="lg:col-span-7 space-y-6">
            <div>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-gray-900 leading-tight">
                Write, import, and share team docs without the friction.
              </h1>
              <p className="mt-3 text-base text-gray-600 max-w-xl leading-relaxed">
                A lightweight collaborative document editor with rich-text formatting,
                instant <span className="font-medium text-gray-800">.txt / .md / .docx</span> import,
                role-based sharing, and reliable saving.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-white border border-gray-200 rounded-xl p-3.5">
                <FileText className="w-4 h-4 text-blue-600 mb-2" />
                <p className="text-sm font-semibold text-gray-900">Rich Editor</p>
                <p className="text-xs text-gray-500 mt-0.5">Headings, lists, auto-save &amp; history</p>
              </div>
              <div className="bg-white border border-gray-200 rounded-xl p-3.5">
                <Upload className="w-4 h-4 text-blue-600 mb-2" />
                <p className="text-sm font-semibold text-gray-900">File Import</p>
                <p className="text-xs text-gray-500 mt-0.5">Convert .txt, .md &amp; .docx to docs</p>
              </div>
              <div className="bg-white border border-gray-200 rounded-xl p-3.5">
                <ShieldCheck className="w-4 h-4 text-blue-600 mb-2" />
                <p className="text-sm font-semibold text-gray-900">Access Control</p>
                <p className="text-xs text-gray-500 mt-0.5">Owner, Editor &amp; Viewer permissions</p>
              </div>
            </div>

            {demoAccounts.length > 0 && (
              <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-xs">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h2 className="text-sm font-semibold text-gray-900">
                      Quick demo sign-in
                    </h2>
                    <p className="text-xs text-gray-500">
                      Jump in as a seeded teammate to explore owned and shared documents.
                    </p>
                  </div>
                  <span className="text-[11px] font-mono text-gray-400 bg-gray-50 border border-gray-200 px-2 py-0.5 rounded">
                    pw: password123
                  </span>
                </div>
                <div className="space-y-2">
                  {demoAccounts.map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      disabled={loading}
                      onClick={() => handleDemoClick(acc.email)}
                      className="w-full flex items-center gap-3 p-2.5 rounded-xl border border-gray-200 hover:border-blue-300 hover:bg-blue-50/40 transition-all text-left disabled:opacity-60"
                    >
                      <span
                        className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-semibold text-white shrink-0"
                        style={{ backgroundColor: acc.avatarColor }}
                      >
                        {getInitials(acc.name)}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-900 truncate">{acc.name}</p>
                        <p className="text-xs text-gray-500 truncate">
                          {acc.title} · {acc.email}
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-gray-400 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: Standard email/password login or register */}
          <div className="lg:col-span-5">
            <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
              <div className="flex items-center gap-1 p-1 bg-gray-100 rounded-lg mb-5">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-colors ${
                    mode === 'login'
                      ? 'bg-white text-gray-900 shadow-xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                  className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-colors ${
                    mode === 'register'
                      ? 'bg-white text-gray-900 shadow-xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Create account
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'register' && (
                  <div>
                    <label htmlFor="auth-name" className="block text-xs font-medium text-gray-700 mb-1.5">
                      Full name
                    </label>
                    <input
                      id="auth-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your name"
                      className="w-full px-3.5 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="auth-email" className="block text-xs font-medium text-gray-700 mb-1.5">
                    Work email
                  </label>
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@ajaia.test"
                    className="w-full px-3.5 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label htmlFor="auth-password" className="block text-xs font-medium text-gray-700 mb-1.5">
                    Password
                  </label>
                  <input
                    id="auth-password"
                    name="password"
                    type="password"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    required
                    minLength={mode === 'register' ? 6 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? 'At least 6 characters' : 'Enter password'}
                    className="w-full px-3.5 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                  />
                </div>

                {error && (
                  <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-60 shadow-xs"
                >
                  {loading
                    ? 'Please wait…'
                    : mode === 'login'
                      ? 'Sign in'
                      : 'Create account'}
                </button>
              </form>

              <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-gray-400">
                <Lock className="w-3 h-3" />
                Passwords hashed with scrypt · HTTP-only session cookie
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
