import { useState, useEffect, useCallback } from 'react';
import { ChefHat, Clock, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { StatusBadge } from '@/components/StatusBadge';
import { useSocketEvent } from '@/hooks/useSocket';
import type { Order, OrderStatus } from '@/types';

const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  PENDING:        'IN_PREPARATION',
  IN_PREPARATION: 'READY',
  READY:          'DELIVERED',
};

const ACTION_LABEL: Partial<Record<OrderStatus, string>> = {
  PENDING:        'Start Preparation',
  IN_PREPARATION: 'Mark Ready',
  READY:          'Deliver',
};

const ACTION_COLOR: Partial<Record<OrderStatus, string>> = {
  PENDING:        'bg-blue-600 hover:bg-blue-700',
  IN_PREPARATION: 'bg-green-600 hover:bg-green-700',
  READY:          'bg-gray-500 hover:bg-gray-600',
};

const COLUMNS: { status: OrderStatus; label: string; color: string; icon: React.ReactNode }[] = [
  { status: 'PENDING',        label: 'Pending',        color: 'border-yellow-400 bg-yellow-50', icon: <Clock size={16} className="text-yellow-600" /> },
  { status: 'IN_PREPARATION', label: 'In Preparation', color: 'border-blue-400 bg-blue-50',    icon: <ChefHat size={16} className="text-blue-600" /> },
  { status: 'READY',          label: 'Ready',          color: 'border-green-400 bg-green-50',  icon: <CheckCircle2 size={16} className="text-green-600" /> },
];

type LoadingSet = Set<string>;

function elapsed(iso: string): string {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diff < 60) return `${diff}s`;
  return `${Math.floor(diff / 60)}m ${diff % 60}s`;
}

export default function Kitchen() {
  const [orders, setOrders]   = useState<Order[]>([]);
  const [loading, setLoading] = useState<LoadingSet>(new Set());
  const [, setTick]           = useState(0);

  useEffect(() => {
    api.get<Order[]>('/orders').then(r =>
      setOrders(r.data.filter(o => o.status !== 'DELIVERED'))
    );
    const interval = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  const handleNewOrder = useCallback((order: Order) => {
    setOrders(prev => {
      if (prev.some(o => o.id === order.id)) return prev;
      return [order, ...prev];
    });
    toast('New order — Table ' + order.tableNumber, { icon: '🔔' });
  }, []);

  const handleUpdatedOrder = useCallback((order: Order) => {
    setOrders(prev => {
      if (order.status === 'DELIVERED') return prev.filter(o => o.id !== order.id);
      return prev.map(o => o.id === order.id ? order : o);
    });
  }, []);

  useSocketEvent<Order>('order:new', handleNewOrder);
  useSocketEvent<Order>('order:updated', handleUpdatedOrder);

  async function advance(order: Order) {
    const next = NEXT_STATUS[order.status];
    if (!next) return;

    setLoading(prev => new Set(prev).add(order.id));
    setOrders(prev =>
      next === 'DELIVERED'
        ? prev.filter(o => o.id !== order.id)
        : prev.map(o => o.id === order.id ? { ...o, status: next } : o)
    );

    try {
      const { data: updated } = await api.patch<Order>(`/orders/${order.id}/status`, { status: next });
      setOrders(prev =>
        updated.status === 'DELIVERED'
          ? prev.filter(o => o.id !== updated.id)
          : prev.map(o => o.id === updated.id ? updated : o)
      );
    } catch {
      setOrders(prev =>
        prev.some(o => o.id === order.id)
          ? prev.map(o => o.id === order.id ? order : o)
          : [...prev, order]
      );
      toast.error('Error updating order');
    } finally {
      setLoading(prev => { const s = new Set(prev); s.delete(order.id); return s; });
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      <div className="flex items-center gap-3 mb-6">
        <ChefHat className="text-brand-600" size={28} />
        <h1 className="text-2xl font-bold text-gray-900">Kitchen — Live</h1>
        <span className="ml-auto flex items-center gap-1.5 text-sm text-green-600 font-medium">
          <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
          Live
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {COLUMNS.map(col => {
          const colOrders = orders
            .filter(o => o.status === col.status)
            .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

          return (
            <div key={col.status} className={`rounded-2xl border-2 ${col.color} p-4`}>
              <div className="flex items-center gap-2 mb-4">
                {col.icon}
                <h2 className="font-semibold text-gray-800">{col.label}</h2>
                <span className="ml-auto bg-white text-gray-700 text-xs font-bold rounded-full px-2.5 py-0.5 shadow-sm">
                  {colOrders.length}
                </span>
              </div>

              <div className="space-y-3">
                {colOrders.length === 0 && (
                  <p className="text-center text-sm text-gray-400 py-6">No orders</p>
                )}
                {colOrders.map(order => (
                  <div key={order.id} className="bg-white rounded-xl p-4 shadow-sm">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex flex-col gap-1">
                        <span className="font-bold text-lg text-gray-900">Table {order.tableNumber}</span>
                        <StatusBadge status={order.status} />
                      </div>
                      <span className="text-xs text-gray-400 font-mono mt-0.5">{elapsed(order.createdAt)}</span>
                    </div>

                    <ul className="text-sm text-gray-700 space-y-1 mb-3">
                      {order.items.map(item => (
                        <li key={item.id} className="flex items-baseline gap-1.5">
                          <span className="font-semibold text-brand-600 w-5 text-right">{item.quantity}×</span>
                          <span>{item.product.name}</span>
                          {item.notes && <span className="text-xs text-gray-400 italic">({item.notes})</span>}
                        </li>
                      ))}
                    </ul>

                    {order.notes && (
                      <p className="text-xs text-gray-500 bg-gray-50 rounded-md px-2.5 py-1.5 mb-3 italic">
                        {order.notes}
                      </p>
                    )}

                    {NEXT_STATUS[order.status] && (
                      <button
                        onClick={() => advance(order)}
                        disabled={loading.has(order.id)}
                        className={`w-full text-sm font-medium py-1.5 rounded-lg text-white transition-colors disabled:opacity-60 ${ACTION_COLOR[order.status]}`}
                      >
                        {loading.has(order.id) ? 'Updating…' : ACTION_LABEL[order.status]}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
