import { useState } from 'react';
import { ChatBubbleDotsIcon } from './Icons';
import { loginUser, signupUser } from '../services/chatService';

export default function AuthCard({ onAuthenticated }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const isSignup = mode === 'signup';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const result = isSignup
        ? await signupUser({ name, email, password })
        : await loginUser({ email, password });

      onAuthenticated(result);
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-[#060b16] p-3 text-slate-100 sm:p-6">
      <div className="w-full max-w-[440px] overflow-hidden rounded-2xl border border-[#1d2739] bg-[#0e1523] shadow-2xl shadow-black/70">
        {/* Header */}
        <div className="flex items-center gap-3.5 border-b border-[#1d2739] px-6 py-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center text-[#00a389]">
            <ChatBubbleDotsIcon className="h-9 w-9" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-white">
              RAG AI Chat
            </h1>
            <p className="text-xs text-slate-400">
              {isSignup ? 'Create your private workspace' : 'Sign in to your AI assistant'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-6">
          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}

          {isSignup && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Full Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your name"
                className="w-full rounded-full border border-[#2f3b4f] bg-[#252f3f] px-4 py-2.5 text-sm text-slate-100 placeholder-slate-400 transition focus:border-[#009680] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-full border border-[#2f3b4f] bg-[#252f3f] px-4 py-2.5 text-sm text-slate-100 placeholder-slate-400 transition focus:border-[#009680] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full rounded-full border border-[#2f3b4f] bg-[#252f3f] px-4 py-2.5 text-sm text-slate-100 placeholder-slate-400 transition focus:border-[#009680] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-2 w-full rounded-full bg-[#008f7a] py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#00a38b] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading
              ? isSignup
                ? 'Creating account...'
                : 'Signing in...'
              : isSignup
                ? 'Sign Up'
                : 'Sign In'}
          </button>

          <p className="pt-1 text-center text-xs text-slate-400">
            {isSignup ? 'Already have an account?' : "Don't have an account?"}{' '}
            <button
              type="button"
              onClick={() => {
                setMode(isSignup ? 'login' : 'signup');
                setError('');
              }}
              className="font-semibold text-[#14b8a6] hover:underline"
            >
              {isSignup ? 'Sign In' : 'Sign Up'}
            </button>
          </p>
        </form>
      </div>
    </div>
  );
}
