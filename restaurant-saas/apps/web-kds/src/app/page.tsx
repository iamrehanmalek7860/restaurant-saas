'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';

const STATUS_ACTIONS: Record<
  string,
  { next: string; label: string; color: string; badge: string }
> = {
  PENDING: {
    next: 'CONFIRMED',
    label: 'Accept Order',
    color: 'bg-sky-500 hover:bg-sky-400 text-slate-950',
    badge: 'bg-amber-500/20 text-amber-400 border-amber-500/40',
  },
  CONFIRMED: {
    next: 'PREPARING',
    label: 'Start Cooking',
    color: 'bg-amber-500 hover:bg-amber-400 text-slate-950',
    badge: 'bg-sky-500/20 text-sky-400 border-sky-500/40',
  },
  PREPARING: {
    next: 'READY',
    label: 'Mark Ready ✓',
    color: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950',
    badge: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
  },
  READY: {
    next: 'COMPLETED',
    label: 'Complete / Served',
    color: 'bg-slate-700 hover:bg-slate-600 text-white',
    badge: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40',
  },
};

function KdsBoard() {
  const searchParams = useSearchParams();
  const branchId = searchParams.get('branchId') || '';
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchOrders = async () => {
    if (!branchId) return;
    try {
      const res = await fetch(`http://localhost:4000/api/branches/${branchId}/orders`);
      const data = await res.json();
      setOrders(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!branchId) {
      setLoading(false);
      return;
    }
    fetchOrders();
    const interval = setInterval(fetchOrders, 3000); // Auto-refresh every 3 seconds
    return () => clearInterval(interval);
  }, [branchId]);

  const handleAdvanceStatus = async (orderId: string, nextStatus: string) => {
    await fetch(`http://localhost:4000/api/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    fetchOrders();
  };

  if (!branchId) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center p-6 text-center">
        Open Kitchen Display via the "Open Kitchen Display (KDS)" button in your Owner Dashboard.
      </div>
    );
  }

  const activeOrders = orders.filter((o) => o.status !== 'COMPLETED' && o.status !== 'CANCELLED');

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6">
      <header className="max-w-7xl mx-auto flex items-center justify-between border-b border-slate-800 pb-4 mb-6">
        <div>
          <h1 className="text-2xl font-black tracking-tight">
            Kitchen Display System (KDS)
          </h1>
          <p className="text-xs text-slate-400">
            Live auto-syncing every 3 seconds • Active Tickets: {activeOrders.length}
          </p>
        </div>
        <span className="px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-xs font-bold">
          ● LIVE KITCHEN FEED
        </span>
      </header>

      {loading ? (
        <p className="text-slate-400">Loading kitchen tickets...</p>
      ) : activeOrders.length === 0 ? (
        <div className="max-w-md mx-auto mt-20 text-center p-8 rounded-2xl border border-slate-800 bg-slate-900/50">
          <p className="text-lg font-bold">No Active Orders</p>
          <p className="text-xs text-slate-400 mt-1">
            New customer orders from table QR menus will pop up here automatically.
          </p>
        </div>
      ) : (
        <div className="max-w-7xl mx-auto grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {activeOrders.map((order) => {
            const action = STATUS_ACTIONS[order.status];
            return (
              <div
                key={order.id}
                className="rounded-2xl border border-slate-800 bg-slate-900 p-5 flex flex-col justify-between shadow-xl"
              >
                <div>
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3">
                    <div>
                      <span className="text-xs text-slate-400 font-semibold">
                        Order #{order.orderNumber}
                      </span>
                      <h2 className="text-xl font-black text-amber-400">{order.tableLabel}</h2>
                    </div>
                    {action && (
                      <span
                        className={`px-2.5 py-1 rounded-lg text-xs font-extrabold border ${action.badge}`}
                      >
                        {order.status}
                      </span>
                    )}
                  </div>

                  <ul className="space-y-2 mb-4">
                    {order.items?.map((item: any) => (
                      <li key={item.id} className="flex items-center justify-between text-sm">
                        <span className="font-semibold text-white">
                          <span className="text-amber-400 font-black mr-2">{item.quantity}x</span>
                          {item.itemName}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {order.notes && (
                    <div className="mb-4 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
                      Note: {order.notes}
                    </div>
                  )}
                </div>

                {action && (
                  <button
                    onClick={() => handleAdvanceStatus(order.id, action.next)}
                    className={`w-full py-3 rounded-xl font-extrabold text-sm transition ${action.color}`}
                  >
                    {action.label}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function KdsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-950 text-white p-8">Loading KDS...</div>}>
      <KdsBoard />
    </Suspense>
  );
}