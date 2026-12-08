'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

type PlanType = 'FREE_TRIAL' | 'STARTER' | 'PRO';

const PLANS: {
  id: PlanType;
  name: string;
  price: string;
  period: string;
  badge?: string;
  description: string;
  features: string[];
}[] = [
  {
    id: 'FREE_TRIAL',
    name: '14-Day Free Trial',
    price: '₹0',
    period: '/ 14 days',
    description: 'Test digital QR ordering and live kitchen display with zero commitment.',
    features: [
      '1 Restaurant Branch',
      'Up to 10 Dining Tables & QR Codes',
      'Live Kitchen Display System (KDS)',
      'Basic Order Analytics',
    ],
  },
  {
    id: 'STARTER',
    name: 'Starter Plan',
    price: '₹999',
    period: '/ month',
    description: 'Everything a single café or casual dining restaurant needs to go digital.',
    features: [
      '1 Restaurant Branch',
      'Up to 25 Dining Tables & QR Codes',
      'Unlimited Menu Categories & Items',
      'Real-time KDS & Order Tracking',
    ],
  },
  {
    id: 'PRO',
    name: 'Pro Growth',
    price: '₹2,499',
    period: '/ month',
    badge: 'Most Popular',
    description: 'Built for high-volume restaurants, multi-branch brands, and full automation.',
    features: [
      'Up to 5 Branches',
      'Unlimited Tables & Custom Branded QRs',
      'Priority KDS + Staff Role Management',
      'Detailed Revenue & Best-Seller Reports',
    ],
  },
];

export default function PlansFirstPage() {
  const router = useRouter();
  const [loggedInUser, setLoggedInUser] = useState<any>(null);

  useEffect(() => {
    const raw = localStorage.getItem('quickserveUser');
    if (raw) {
      try {
        setLoggedInUser(JSON.parse(raw));
      } catch {}
    }
  }, []);

  const handlePlanClick = (planId: PlanType) => {
    localStorage.setItem('selectedPlan', planId);

    // If already logged in, skip login and go straight to animated setup wizard
    if (loggedInUser?.id) {
      router.push('/setup');
    } else {
      router.push(`/login?plan=${planId}`);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      {/* Top Navbar: ONLY Login button on the right */}
      <header className="border-b border-slate-800 bg-slate-950/85 backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="h-8 w-8 rounded-lg bg-amber-500 text-slate-950 font-black flex items-center justify-center">
              Q
            </span>
            <span className="text-xl font-bold tracking-tight">QuickServe QR</span>
          </div>

          <a
            href="/login"
            className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm px-5 py-2 rounded-lg transition"
          >
            {loggedInUser ? `Logged in (${loggedInUser.name})` : 'Login'}
          </a>
        </div>
      </header>

      {/* Hero + Plans First */}
      <section className="max-w-5xl mx-auto px-6 pt-14 pb-8 text-center">
        <span className="inline-block px-3 py-1 text-xs font-semibold tracking-wider uppercase rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/30 mb-4">
          Step 1 of 3 • Choose Your Plan
        </span>
        <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight leading-tight">
          Turn Every Table Into a{' '}
          <span className="text-amber-400">Self-Ordering Digital Menu</span>
        </h1>
        <p className="mt-4 text-base md:text-lg text-slate-400 max-w-2xl mx-auto">
          Select a plan below. Next you'll sign in once, then set up your restaurant step by
          step.
        </p>
      </section>

      <section className="max-w-6xl mx-auto px-6 pb-20">
        <div className="grid md:grid-cols-3 gap-8">
          {PLANS.map((plan) => (
            <div
              key={plan.id}
              className={`relative rounded-2xl p-7 border transition flex flex-col justify-between ${
                plan.badge
                  ? 'border-amber-500/60 bg-slate-900/90 shadow-xl shadow-amber-500/10'
                  : 'border-slate-800 bg-slate-900/50 hover:border-slate-700'
              }`}
            >
              {plan.badge && (
                <span className="absolute -top-3 right-6 bg-amber-500 text-slate-950 text-xs font-bold px-3 py-1 rounded-full">
                  {plan.badge}
                </span>
              )}

              <div>
                <h2 className="text-xl font-bold">{plan.name}</h2>
                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-4xl font-extrabold text-white">{plan.price}</span>
                  <span className="text-sm text-slate-400">{plan.period}</span>
                </div>
                <p className="mt-3 text-sm text-slate-400">{plan.description}</p>

                <ul className="mt-6 space-y-3 text-sm text-slate-300">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-center gap-2">
                      <span className="text-emerald-400 font-bold">✓</span>
                      {feat}
                    </li>
                  ))}
                </ul>
              </div>

              <button
                onClick={() => handlePlanClick(plan.id)}
                className="mt-8 w-full py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm transition cursor-pointer"
              >
                Select {plan.name} →
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}