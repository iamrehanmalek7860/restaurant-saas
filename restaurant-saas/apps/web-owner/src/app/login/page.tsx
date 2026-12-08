'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [selectedPlan, setSelectedPlan] = useState<string>('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const planFromUrl = searchParams.get('plan');
    const savedPlan = localStorage.getItem('selectedPlan') || '';
    const activePlan = planFromUrl || savedPlan;
    if (activePlan) {
      setSelectedPlan(activePlan);
      localStorage.setItem('selectedPlan', activePlan);
    }
  }, [searchParams]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const endpoint =
        mode === 'register'
          ? 'http://localhost:4000/api/auth/register'
          : 'http://localhost:4000/api/auth/login';

      const payload =
        mode === 'register' ? { name, email, password } : { email, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Authentication failed');
      }

      // Store logged-in user session so login is NEVER asked again
      localStorage.setItem('quickserveUser', JSON.stringify(data.user));

      const planNow = localStorage.getItem('selectedPlan') || selectedPlan;

      if (planNow) {
        router.push('/setup');
      } else if (data.activeRestaurantId) {
        localStorage.setItem('activeRestaurantId', data.activeRestaurantId);
        router.push(`/dashboard?restaurantId=${data.activeRestaurantId}`);
      } else {
        router.push('/');
      }
    } catch (err: any) {
      setError(err.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
        <div className="flex items-center justify-between mb-6">
          <a href="/" className="flex items-center gap-2">
            <span className="h-8 w-8 rounded-lg bg-amber-500 text-slate-950 font-black flex items-center justify-center">
              Q
            </span>
            <span className="text-xl font-bold">QuickServe QR</span>
          </a>
          {selectedPlan && (
            <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30 text-xs font-bold">
              Plan: {selectedPlan}
            </span>
          )}
        </div>

        <h1 className="text-2xl font-bold">
          {mode === 'login' ? 'Sign In to Continue' : 'Create Owner Account'}
        </h1>
        <p className="text-sm text-slate-400 mt-1 mb-5">
          {selectedPlan
            ? 'Login once—after this, you will go straight to your animated restaurant setup.'
            : 'Sign in to access your restaurant dashboard.'}
        </p>

        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-950 border border-slate-800 mb-5">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`py-2 rounded-lg text-xs font-bold transition ${
              mode === 'login' ? 'bg-amber-500 text-slate-950' : 'text-slate-400'
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`py-2 rounded-lg text-xs font-bold transition ${
              mode === 'register' ? 'bg-amber-500 text-slate-950' : 'text-slate-400'
            }`}
          >
            New Account
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/40 text-red-300 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleAuthSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Your Full Name</label>
              <input
                required
                type="text"
                placeholder="e.g., Rehan Malek"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Email Address</label>
            <input
              required
              type="email"
              placeholder="owner@restaurant.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Password</label>
            <input
              required
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm transition disabled:opacity-50"
          >
            {loading
              ? 'Please wait...'
              : selectedPlan
              ? 'Continue to Restaurant Setup →'
              : mode === 'login'
              ? 'Login →'
              : 'Create Account →'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-950 text-white p-10">Loading...</div>}>
      <LoginContent />
    </Suspense>
  );
}