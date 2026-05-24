'use client';

import { useState } from 'react';

export default function LoginPage() {
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!password.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const params = new URLSearchParams(window.location.search);
      const next = params.get('next') || '/';
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Wrong password');
      }
      window.location.href = next;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed');
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-sm bg-white rounded-2xl border border-zinc-100 p-6 space-y-4"
      >
        <div>
          <div className="w-12 h-12 rounded-full bg-emerald-500 text-white flex items-center justify-center text-xl font-bold mb-3">
            F
          </div>
          <h1 className="text-xl font-bold">Food Tracker</h1>
          <p className="text-sm text-zinc-500 mt-1">Enter your password to continue.</p>
        </div>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoFocus
          placeholder="Password"
          className="w-full rounded-xl border border-zinc-200 bg-white px-4 py-3 focus:border-zinc-900 focus:outline-none"
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={!password.trim() || submitting}
          className="w-full rounded-xl bg-zinc-900 text-white py-3 font-medium disabled:opacity-50"
        >
          {submitting ? 'Checking…' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}
