'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

const STEPS = [
  {
    key: 'restaurantName',
    title: 'What is your restaurant name?',
    subtitle: 'This name appears on your QR menu, table tents, and Kitchen Display.',
    placeholder: 'e.g., Royal Spice Kitchen',
    type: 'text',
  },
  {
    key: 'cuisines',
    title: 'Which cuisines do you serve?',
    subtitle: 'Customers will see these tags right on your digital menu.',
    placeholder: 'e.g., North Indian, Mughlai, Tandoor',
    type: 'text',
  },
  {
    key: 'address',
    title: 'Where is your main outlet located?',
    subtitle: 'Enter street, landmark, or city address.',
    placeholder: 'e.g., Vesu Main Road, Surat',
    type: 'text',
  },
  {
    key: 'phone',
    title: 'What is your restaurant contact number?',
    subtitle: 'Used for branch & order coordination.',
    placeholder: 'e.g., +91 98765 43210',
    type: 'text',
  },
  {
    key: 'openingHours',
    title: 'What are your daily opening hours?',
    subtitle: 'Guests will see when your kitchen is open.',
    placeholder: 'e.g., 10:30 AM - 11:30 PM',
    type: 'text',
  },
  {
    key: 'brandColor',
    title: 'Pick your signature brand color',
    subtitle: 'Your customer QR menu buttons & badges will match this color.',
    placeholder: '#f59e0b',
    type: 'color',
  },
] as const;

export default function AnimatedSetupWizard() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [plan, setPlan] = useState<string>('PRO');
  const [stepIndex, setStepIndex] = useState(0);
  const [animKey, setAnimKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [values, setValues] = useState<Record<string, string>>({
    restaurantName: '',
    cuisines: '',
    address: '',
    phone: '',
    openingHours: '10:00 AM - 11:00 PM',
    brandColor: '#f59e0b',
  });

  useEffect(() => {
    const rawUser = localStorage.getItem('quickserveUser');
    const savedPlan = localStorage.getItem('selectedPlan') || 'PRO';
    setPlan(savedPlan);

    if (!rawUser) {
      router.push('/login');
      return;
    }

    try {
      setUser(JSON.parse(rawUser));
    } catch {
      router.push('/login');
    }
  }, [router]);

  const currentStep = STEPS[stepIndex];
  const currentValue = values[currentStep.key] || '';

  const goToStep = (nextIdx: number) => {
    setError('');
    setStepIndex(nextIdx);
    setAnimKey((k) => k + 1);
  };

  const handleNextOrFinish = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError('');

    if (currentStep.key === 'restaurantName' && !currentValue.trim()) {
      setError('Please enter your restaurant name to continue.');
      return;
    }

    if (stepIndex < STEPS.length - 1) {
      goToStep(stepIndex + 1);
      return;
    }

    // Final step: save restaurant to PostgreSQL database
    setSubmitting(true);
    try {
      const res = await fetch('http://localhost:4000/api/restaurants/wizard-create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user?.id,
          ownerName: user?.name,
          ownerEmail: user?.email,
          restaurantName: values.restaurantName,
          cuisines: values.cuisines,
          address: values.address,
          phone: values.phone,
          openingHours: values.openingHours,
          brandColor: values.brandColor,
          plan,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to save restaurant');
      }

      localStorage.removeItem('selectedPlan');
      localStorage.setItem('activeRestaurantId', data.restaurantId);
      router.push(`/dashboard?restaurantId=${data.restaurantId}`);
    } catch (err: any) {
      setError(err.message || 'Something went wrong');
      setSubmitting(false);
    }
  };

  const progressPercent = Math.round(((stepIndex + 1) / STEPS.length) * 100);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between px-6 py-8">
      <style jsx global>{`
        @keyframes stepSlideIn {
          from {
            opacity: 0;
            transform: translateY(22px) scale(0.98);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        .animate-step-in {
          animation: stepSlideIn 0.36s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
      `}</style>

      {/* Top Progress Header */}
      <header className="max-w-2xl w-full mx-auto">
        <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
          <span>
            Step {stepIndex + 1} of {STEPS.length} • Plan:{' '}
            <strong className="text-amber-400">{plan}</strong>
          </span>
          <span>{progressPercent}%</span>
        </div>
        <div className="h-2 w-full rounded-full bg-slate-900 overflow-hidden border border-slate-800">
          <div
            style={{
              width: `${progressPercent}%`,
              backgroundColor: values.brandColor || '#f59e0b',
            }}
            className="h-full transition-all duration-300"
          />
        </div>
      </header>

      {/* Animated Single-Question Card */}
      <main className="max-w-2xl w-full mx-auto my-auto py-10">
        <div
          key={animKey}
          className="animate-step-in rounded-3xl border border-slate-800 bg-slate-900/90 p-8 md:p-10 shadow-2xl"
        >
          <p className="text-xs font-bold uppercase tracking-widest text-amber-400 mb-2">
            Question {stepIndex + 1}
          </p>
          <h1 className="text-2xl md:text-4xl font-extrabold text-white leading-snug">
            {currentStep.title}
          </h1>
          <p className="text-sm text-slate-400 mt-2 mb-7">{currentStep.subtitle}</p>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/40 text-red-300 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleNextOrFinish} className="space-y-6">
            {currentStep.type === 'color' ? (
              <div className="flex items-center gap-4">
                <input
                  type="color"
                  value={currentValue || '#f59e0b'}
                  onChange={(e) =>
                    setValues((prev) => ({ ...prev, [currentStep.key]: e.target.value }))
                  }
                  className="h-16 w-24 rounded-xl bg-slate-950 border border-slate-700 cursor-pointer"
                />
                <div>
                  <div className="text-sm font-bold text-white">
                    Selected Color: {currentValue}
                  </div>
                  <div className="text-xs text-slate-400">
                    Click the color box to choose your restaurant theme.
                  </div>
                </div>
              </div>
            ) : (
              <input
                autoFocus
                type="text"
                placeholder={currentStep.placeholder}
                value={currentValue}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, [currentStep.key]: e.target.value }))
                }
                className="w-full rounded-2xl bg-slate-950 border border-slate-700 px-5 py-4 text-lg text-white focus:border-amber-500 focus:outline-none transition"
              />
            )}

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={stepIndex === 0}
                onClick={() => goToStep(stepIndex - 1)}
                className="px-5 py-3 rounded-xl border border-slate-700 text-sm font-bold text-slate-300 hover:bg-slate-800 disabled:opacity-30 transition"
              >
                ← Back
              </button>

              <button
                type="submit"
                disabled={submitting}
                style={{ backgroundColor: values.brandColor || '#f59e0b' }}
                className="px-7 py-3 rounded-xl text-slate-950 font-extrabold text-sm hover:opacity-95 transition disabled:opacity-50 cursor-pointer"
              >
                {submitting
                  ? 'Saving to Database...'
                  : stepIndex === STEPS.length - 1
                  ? 'Finish & Launch Restaurant ✓'
                  : 'Next Step →'}
              </button>
            </div>
          </form>
        </div>
      </main>

      <footer className="max-w-2xl w-full mx-auto text-center text-xs text-slate-500">
        Logged in as {user?.email || '...'} • Press Enter to continue
      </footer>
    </div>
  );
}