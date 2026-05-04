import { useState, useEffect, useCallback } from 'react';
import { Plus, Trash2, Send, Minus, History, X, Clock } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { StatusBadge } from '@/components/StatusBadge';
import { useSocketEvent } from '@/hooks/useSocket';
import type { Product, Order, OrderStatus, Category } from '@/types';

const CATEGORY_LABELS: Record<Category, string> = {
  STARTER:    'Starters',
  MAIN_COURSE:'Main Courses',
  DESSERT:    'Desserts',
  DRINK:      'Drinks',
  OTHER:      'Other',
};

const NOTE_STYLE: Record<Exclude<OrderStatus, 'DELIVERED'>, { wrap: string; header: string; badge: string }> = {
  PENDING:        { wrap: 'bg-amber-50  border-amber-200',    header: 'bg-amber-100  text-amber-900',    badge: 'bg-amber-200  text-amber-800'  },
  IN_PREPARATION: { wrap: 'bg-sky-50    border-sky-200',      header: 'bg-sky-100    text-sky-900',      badge: 'bg-sky-200    text-sky-800'    },
  READY:          { wrap: 'bg-emerald-50 border-emerald-200', header: 'bg-emerald-100 text-emerald-900', badge: 'bg-emerald-200 text-emerald-800' },
};

const STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING:        'Pending',
  IN_PREPARATION: 'In Preparation',
  READY:          'Ready',
  DELIVERED:      'Delivered',
};

interface CartItem { product: Product; quantity: number; notes: string }

function elapsed(iso: string) {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m`;
}

export default function DiningRoom() {
  const [products, setProducts]       = useState<Product[]>([]);
  const [orders, setOrders]           = useState<Order[]>([]);
  const [cart, setCart]               = useState<CartItem[]>([]);
  const [tableNumber, setTableNumber] = useState(1);
  const [orderNotes, setOrderNotes]   = useState('');
  const [submitting, setSubmitting]   = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [, setTick]                   = useState(0);

  useEffect(() => {
    api.get<Product[]>('/products').then(r => setProducts(r.data));
    api.get<Order[]>('/orders').then(r => setOrders(r.data));
    const t = setInterval(() => setTick(n => n + 1), 10000);
    return () => clearInterval(t);
  }, []);

  const handleProductCreated = useCallback((p: Product) => {
    setProducts(prev => [...prev, p].sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name)));
  }, []);
  const handleProductUpdated = useCallback((p: Product) => {
    setProducts(prev => prev.map(x => x.id === p.id ? p : x));
  }, []);
  const handleProductDeleted = useCallback(({ id }: { id: string }) => {
    setProducts(prev => prev.filter(x => x.id !== id));
    setCart(prev => prev.filter(i => i.product.id !== id));
  }, []);

  useSocketEvent<Product>('product:created', handleProductCreated);
  useSocketEvent<Product>('product:updated', handleProductUpdated);
  useSocketEvent<{ id: string }>('product:deleted', handleProductDeleted);

  const handleNewOrder = useCallback((order: Order) => {
    setOrders(prev => prev.some(o => o.id === order.id) ? prev : [order, ...prev]);
  }, []);
  const handleUpdatedOrder = useCallback((order: Order) => {
    setOrders(prev => prev.map(o => o.id === order.id ? order : o));
  }, []);
  const handleDeletedOrder = useCallback(({ id }: { id: string }) => {
    setOrders(prev => prev.filter(o => o.id !== id));
  }, []);

  useSocketEvent<Order>('order:new', handleNewOrder);
  useSocketEvent<Order>('order:updated', handleUpdatedOrder);
  useSocketEvent<{ id: string }>('order:deleted', handleDeletedOrder);

  function addToCart(product: Product) {
    setCart(prev => {
      const ex = prev.find(i => i.product.id === product.id);
      if (ex) return prev.map(i => i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i);
      return [...prev, { product, quantity: 1, notes: '' }];
    });
  }
  function updateQty(id: string, delta: number) {
    setCart(prev => prev.map(i => i.product.id === id ? { ...i, quantity: i.quantity + delta } : i).filter(i => i.quantity > 0));
  }

  const cartTotal = cart.reduce((s, i) => s + i.product.price * i.quantity, 0);
  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);

  const available = products.filter(p => p.available);
  const grouped = available.reduce<Partial<Record<Category, Product[]>>>((acc, p) => {
    if (!acc[p.category]) acc[p.category] = [];
    acc[p.category]!.push(p);
    return acc;
  }, {});

  async function submitOrder() {
    if (cart.length === 0) { toast.error('Cart is empty'); return; }
    setSubmitting(true);
    try {
      const { data: newOrder } = await api.post<Order>('/orders', {
        tableNumber,
        notes: orderNotes || undefined,
        items: cart.map(i => ({ productId: i.product.id, quantity: i.quantity, notes: i.notes || undefined })),
      });
      setOrders(prev => prev.some(o => o.id === newOrder.id) ? prev : [newOrder, ...prev]);
      setCart([]);
      setOrderNotes('');
      toast.success(`Order for table ${tableNumber} sent to kitchen!`);
    } catch {
      toast.error('Error sending order');
    } finally {
      setSubmitting(false);
    }
  }

  const activeOrders  = orders.filter(o => o.status !== 'DELIVERED')
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  const historyOrders = orders.filter(o => o.status === 'DELIVERED')
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  return (
    <div className="h-[calc(100vh-56px)] flex flex-col overflow-hidden bg-gray-50">

      {/* Sticky notes band */}
      <div className="flex-none border-b border-gray-200 bg-white px-4 py-3">
        <div className="flex items-center gap-3 mb-2">
          <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
            Active Orders ({activeOrders.length})
          </span>
          <button
            onClick={() => setShowHistory(true)}
            className="ml-auto flex items-center gap-1.5 text-xs text-gray-500 hover:text-brand-600 transition-colors"
          >
            <History size={14} />
            History ({historyOrders.length})
          </button>
        </div>

        {activeOrders.length === 0 ? (
          <p className="text-xs text-gray-400 py-1">No active orders</p>
        ) : (
          <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-thin">
            {activeOrders.map((order, i) => {
              const style = NOTE_STYLE[order.status as Exclude<OrderStatus, 'DELIVERED'>];
              // alternate tilt so adjacent notes don't look like a uniform grid
              const rotate = i % 2 === 0 ? '-rotate-1' : 'rotate-1';
              return (
                <div
                  key={order.id}
                  className={`flex-none w-40 rounded-lg border shadow-sm ${style.wrap} ${rotate} transition-transform hover:rotate-0 hover:shadow-md`}
                >
                  <div className={`flex items-center justify-between px-3 py-1.5 rounded-t-lg ${style.header}`}>
                    <span className="font-bold text-sm">Table {order.tableNumber}</span>
                    <span className="flex items-center gap-0.5 text-xs opacity-70">
                      <Clock size={10} />
                      {elapsed(order.createdAt)}
                    </span>
                  </div>
                  <div className="px-3 py-2 space-y-1">
                    <ul className="text-xs space-y-0.5 text-gray-700">
                      {order.items.slice(0, 3).map(item => (
                        <li key={item.id} className="truncate">
                          <span className="font-semibold">{item.quantity}×</span> {item.product.name}
                        </li>
                      ))}
                      {order.items.length > 3 && (
                        <li className="text-gray-400">+{order.items.length - 3} more…</li>
                      )}
                    </ul>
                    <span className={`inline-block mt-1 text-xs font-medium px-2 py-0.5 rounded-full ${style.badge}`}>
                      {STATUS_LABEL[order.status]}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Main content: menu + cart */}
      <div className="flex-1 flex overflow-hidden">

        {/* Menu */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          <h1 className="text-lg font-bold text-gray-900 mb-4">Order Registration</h1>
          {(Object.keys(CATEGORY_LABELS) as Category[]).map(cat => {
            const items = grouped[cat];
            if (!items?.length) return null;
            return (
              <div key={cat} className="mb-5">
                <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-2">
                  {CATEGORY_LABELS[cat]}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                  {items.map(p => {
                    const inCart = cart.find(i => i.product.id === p.id);
                    return (
                      <button
                        key={p.id}
                        onClick={() => addToCart(p)}
                        className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-all group ${
                          inCart ? 'border-brand-400 bg-brand-50 shadow-sm' : 'border-gray-200 bg-white hover:border-brand-300 hover:shadow-sm'
                        }`}
                      >
                        <div className="flex-none w-11 h-11 rounded-lg overflow-hidden bg-gray-100">
                          {p.imageUrl
                            ? <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover" />
                            : <div className="w-full h-full flex items-center justify-center text-lg select-none">🍽️</div>
                          }
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            {inCart && (
                              <span className="flex-none w-4 h-4 bg-brand-600 text-white text-xs rounded-full flex items-center justify-center font-bold">
                                {inCart.quantity}
                              </span>
                            )}
                            <span className={`text-sm font-medium truncate ${inCart ? 'text-brand-700' : 'text-gray-900'}`}>
                              {p.name}
                            </span>
                          </div>
                          <span className="text-xs font-semibold text-brand-600">€{p.price.toFixed(2)}</span>
                        </div>
                        <Plus size={14} className="flex-none text-gray-400 group-hover:text-brand-500" />
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Cart */}
        <div className="w-80 xl:w-96 border-l border-gray-200 bg-white flex flex-col">
          <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
            <span className="font-semibold text-gray-900">Cart</span>
            {cartCount > 0 && (
              <span className="bg-brand-600 text-white text-xs font-bold rounded-full px-2 py-0.5">
                {cartCount} item{cartCount !== 1 ? 's' : ''}
              </span>
            )}
          </div>

          <div className="px-4 py-2 border-b border-gray-100 flex items-center gap-3">
            <span className="text-sm text-gray-500">Table</span>
            <div className="flex items-center gap-1">
              <button onClick={() => setTableNumber(n => Math.max(1, n - 1))}
                className="w-7 h-7 rounded-full border border-gray-300 flex items-center justify-center text-gray-600 hover:bg-gray-100">
                <Minus size={12} />
              </button>
              <span className="w-8 text-center font-bold text-gray-900">{tableNumber}</span>
              <button onClick={() => setTableNumber(n => n + 1)}
                className="w-7 h-7 rounded-full border border-gray-300 flex items-center justify-center text-gray-600 hover:bg-gray-100">
                <Plus size={12} />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
            {cart.length === 0 ? (
              <p className="text-sm text-gray-400 text-center pt-6">Click a product to add it</p>
            ) : cart.map(item => (
              <div key={item.product.id} className="flex items-center gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{item.product.name}</p>
                  <p className="text-xs text-brand-600">€{(item.product.price * item.quantity).toFixed(2)}</p>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => updateQty(item.product.id, -1)}
                    className="w-6 h-6 rounded-full border border-gray-300 flex items-center justify-center text-gray-600 hover:bg-gray-100 text-sm">−</button>
                  <span className="w-5 text-center text-sm font-medium">{item.quantity}</span>
                  <button onClick={() => updateQty(item.product.id, 1)}
                    className="w-6 h-6 rounded-full border border-gray-300 flex items-center justify-center text-gray-600 hover:bg-gray-100 text-sm">+</button>
                </div>
                <button onClick={() => setCart(prev => prev.filter(i => i.product.id !== item.product.id))}
                  className="text-red-400 hover:text-red-600 ml-1">
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>

          <div className="px-4 pb-4 pt-2 border-t border-gray-100 space-y-2">
            <textarea
              placeholder="Order notes…"
              value={orderNotes}
              onChange={e => setOrderNotes(e.target.value)}
              rows={2}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none resize-none"
            />
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-gray-900">Total: €{cartTotal.toFixed(2)}</span>
            </div>
            <button
              onClick={submitOrder}
              disabled={submitting || cart.length === 0}
              className="w-full flex items-center justify-center gap-2 bg-brand-600 text-white py-2.5 rounded-lg hover:bg-brand-700 disabled:opacity-50 transition-colors font-medium text-sm"
            >
              <Send size={15} />
              {submitting ? 'Sending…' : 'Send to Kitchen'}
            </button>
          </div>
        </div>
      </div>

      {/* History panel */}
      {showHistory && (
        <div className="fixed inset-0 z-50 flex">
          <div className="flex-1 bg-black/40" onClick={() => setShowHistory(false)} />
          <div className="w-full max-w-md bg-white shadow-2xl flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b">
              <div>
                <h2 className="text-lg font-bold text-gray-900">Order History</h2>
                <p className="text-xs text-gray-500">
                  {historyOrders.length} delivered order{historyOrders.length !== 1 ? 's' : ''}
                </p>
              </div>
              <button onClick={() => setShowHistory(false)} className="p-1 hover:bg-gray-100 rounded-md">
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {historyOrders.length === 0 && (
                <p className="text-sm text-gray-400 text-center py-10">No delivered orders yet</p>
              )}
              {historyOrders.map(order => {
                const total = order.items.reduce((s, i) => s + i.product.price * i.quantity, 0);
                return (
                  <div key={order.id} className="bg-gray-50 rounded-xl p-4 border border-gray-100">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-semibold text-gray-900">Table {order.tableNumber}</span>
                      <div className="text-right">
                        <p className="text-sm font-bold text-brand-600">€{total.toFixed(2)}</p>
                        <p className="text-xs text-gray-400">
                          {new Date(order.updatedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    </div>
                    <ul className="text-sm text-gray-600 space-y-0.5">
                      {order.items.map(item => (
                        <li key={item.id} className="flex justify-between">
                          <span>{item.quantity}× {item.product.name}</span>
                          <span className="text-gray-400">€{(item.product.price * item.quantity).toFixed(2)}</span>
                        </li>
                      ))}
                    </ul>
                    {order.notes && (
                      <p className="text-xs text-gray-400 mt-2 italic">"{order.notes}"</p>
                    )}
                    <div className="mt-2 pt-2 border-t border-gray-100 flex items-center justify-between text-xs text-gray-400">
                      <span>by {order.createdBy.name}</span>
                      <StatusBadge status={order.status} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
