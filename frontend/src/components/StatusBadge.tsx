import type { OrderStatus } from '@/types';

const config: Record<OrderStatus, { label: string; className: string }> = {
  PENDING:        { label: 'Pending',        className: 'bg-yellow-100 text-yellow-800 border-yellow-300' },
  IN_PREPARATION: { label: 'In Preparation', className: 'bg-blue-100 text-blue-800 border-blue-300' },
  READY:          { label: 'Ready',          className: 'bg-green-100 text-green-800 border-green-300' },
  DELIVERED:      { label: 'Delivered',      className: 'bg-gray-100 text-gray-600 border-gray-300' },
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  const { label, className } = config[status];
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${className}`}>
      {label}
    </span>
  );
}
