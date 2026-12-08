'use client';

import React, { useEffect, useState } from 'react';

export default function SuperAdminConsole() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadOverview = async () => {
    try {
      const res = await fetch('http://localhost:4000/api/admin/overview');
      const json = await res.json();
      setData(json);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const handlePlanChange = async (restaurantId: string, plan: string) => {
    await fetch(`http://localhost:4000/api/admin/restaurants/${restaurantId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan }),
    });
    loadOverview();
  };

  const handleToggleActive = async (restaurantId: string, currentActive: boolean) => {
    await fetch(`http://localhost:4000/api/admin/restaurants/${restaurantId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !currentActive }),
    });
    loadOverview();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center">
        Loading Super Admin Control Center...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-16">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-900/90 px-6 py-5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="h-9 w-9 rounded-xl bg-rose-500 text-white font-black flex items-center justify-center">
              SA
            </span>
            <div>
              <h1 className="text-xl font-black tracking-tight">
                QuickServe QR — Super Admin Console
              </h1>
              <p className="text-xs text-slate-400">
                SaaS Founder Control Panel • Tenants, Subscriptions & Platform GMV
              </p>
            </div>
          </div>

          <a
            href="http://localhost:3001"
            target="_blank"
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition"
          >
            Open Owner Portal ↗
          </a>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 pt-8 space-y-8">
        {/* Top 4 KPI Cards */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <p className="text-xs font-semibold uppercase text-slate-400">Total Restaurants</p>
            <p className="text-3xl font-black mt-2 text-white">
              {data?.metrics?.totalRestaurants || 0}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <p className="text-xs font-semibold uppercase text-slate-400">Active Tenants</p>
            <p className="text-3xl font-black mt-2 text-emerald-400">
              {data?.metrics?.activeRestaurants || 0}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <p className="text-xs font-semibold uppercase text-slate-400">Platform Total Orders</p>
            <p className="text-3xl font-black mt-2 text-sky-400">
              {data?.metrics?.totalOrders || 0}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <p className="text-xs font-semibold uppercase text-slate-400">Total Processed GMV</p>
            <p className="text-3xl font-black mt-2 text-amber-400">
              ₹{((data?.metrics?.totalGmvPaise || 0) / 100).toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        {/* All Registered Restaurants Table */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
            <h2 className="text-lg font-bold">Onboarded Restaurants ({data?.restaurants?.length || 0})</h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-950 text-slate-400 text-xs uppercase">
                <tr>
                  <th className="px-6 py-3.5">Restaurant & Address</th>
                  <th className="px-6 py-3.5">Owner</th>
                  <th className="px-6 py-3.5">Orders</th>
                  <th className="px-6 py-3.5">Revenue (GMV)</th>
                  <th className="px-6 py-3.5">Subscription Plan</th>
                  <th className="px-6 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {data?.restaurants?.map((rest: any) => (
                  <tr key={rest.id} className="hover:bg-slate-800/40 transition">
                    <td className="px-6 py-4">
                      <div className="font-bold text-white">{rest.name}</div>
                      <div className="text-xs text-slate-400">{rest.address}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-medium text-slate-200">{rest.ownerName}</div>
                      <div className="text-xs text-slate-400">{rest.ownerEmail}</div>
                    </td>
                    <td className="px-6 py-4 font-bold text-sky-400">{rest.totalOrders}</td>
                    <td className="px-6 py-4 font-bold text-emerald-400">
                      ₹{(rest.gmvPaise / 100).toLocaleString('en-IN')}
                    </td>
                    <td className="px-6 py-4">
                      <select
                        value={rest.plan}
                        onChange={(e) => handlePlanChange(rest.id, e.target.value)}
                        className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-1.5 text-xs font-bold text-amber-400"
                      >
                        <option value="FREE_TRIAL">FREE_TRIAL</option>
                        <option value="STARTER">STARTER (₹999)</option>
                        <option value="PRO">PRO (₹2,499)</option>
                        <option value="ENTERPRISE">ENTERPRISE</option>
                      </select>
                    </td>
                    <td className="px-6 py-4">
                      <button
                        onClick={() => handleToggleActive(rest.id, rest.isActive)}
                        className={`px-3 py-1 rounded-full text-xs font-bold transition ${
                          rest.isActive
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                        }`}
                      >
                        {rest.isActive ? '● Active' : '⏸ Suspended'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}